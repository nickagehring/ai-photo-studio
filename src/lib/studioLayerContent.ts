import { createEmptyLayerDataUrl } from "@/lib/studioDrawOps";
import type { StudioLayer } from "@/lib/studioLayerModel";
import { drawLayerOnCanvas } from "@/lib/studioLayerTransform";

export type StudioLayerContent = {
  dataUrl: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  rotationDeg: number;
};

export type StudioLayerContentById = Record<string, StudioLayerContent>;

function outputMime(mimeType: string): string {
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    return "image/jpeg";
  }
  if (mimeType === "image/webp") {
    return "image/webp";
  }
  return "image/png";
}

function supportsTransparency(mimeType: string): boolean {
  return mimeType !== "image/jpeg" && mimeType !== "image/jpg";
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load layer image"));
    img.src = dataUrl;
  });
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadCachedImage(dataUrl: string): Promise<HTMLImageElement> {
  let pending = imageCache.get(dataUrl);
  if (!pending) {
    pending = loadImage(dataUrl);
    imageCache.set(dataUrl, pending);
    void pending.catch(() => {
      imageCache.delete(dataUrl);
    });
  }
  return pending;
}

export function backgroundLayerContent(image: {
  dataUrl: string;
  width: number;
  height: number;
}): StudioLayerContent {
  return {
    dataUrl: image.dataUrl,
    width: image.width,
    height: image.height,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
  };
}

export function drawingLayerContent(
  docWidth: number,
  docHeight: number,
  dataUrl?: string
): StudioLayerContent {
  return {
    dataUrl: dataUrl ?? createEmptyLayerDataUrl(docWidth, docHeight),
    width: docWidth,
    height: docHeight,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
  };
}

export function pastedLayerContent(clipboard: {
  dataUrl: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}): StudioLayerContent {
  return {
    dataUrl: clipboard.dataUrl,
    width: clipboard.width,
    height: clipboard.height,
    offsetX: clipboard.offsetX,
    offsetY: clipboard.offsetY,
    rotationDeg: 0,
  };
}

export function layerContentSelectionBounds(
  imageWidth: number,
  imageHeight: number,
  content: Pick<StudioLayerContent, "offsetX" | "offsetY" | "width" | "height">
): { x: number; y: number; width: number; height: number } {
  const visibleRight = Math.min(imageWidth, content.offsetX + content.width);
  const visibleBottom = Math.min(imageHeight, content.offsetY + content.height);
  return {
    x: Math.max(0, content.offsetX),
    y: Math.max(0, content.offsetY),
    width: Math.max(0, visibleRight - Math.max(0, content.offsetX)),
    height: Math.max(0, visibleBottom - Math.max(0, content.offsetY)),
  };
}

export function drawLayerPixelsOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
): void {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
}

export function drawLayerPreviewOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  pixelMode: boolean
): void {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  ctx.imageSmoothingEnabled = !pixelMode;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
}

export function resampleLayerBitmapSync(
  img: HTMLImageElement,
  width: number,
  height: number,
  mimeType = "image/png"
): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not resample layer");
  }
  drawLayerPixelsOnCanvas(ctx, img, canvas.width, canvas.height);
  return canvas.toDataURL(mimeType);
}

export async function resampleLayerBitmap(
  dataUrl: string,
  width: number,
  height: number
): Promise<string> {
  const img = await loadCachedImage(dataUrl);
  return resampleLayerBitmapSync(img, width, height);
}

async function paintStudioLayerStack(
  ctx: CanvasRenderingContext2D,
  docWidth: number,
  docHeight: number,
  layers: StudioLayer[],
  contentsByLayerId: StudioLayerContentById,
  excluded: Set<string>,
  background: "clear" | "white" | "canvas"
): Promise<void> {
  if (background === "white") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, docWidth, docHeight);
  } else if (background === "canvas") {
    ctx.fillStyle = "#2a2d2d";
    ctx.fillRect(0, 0, docWidth, docHeight);
  } else {
    ctx.clearRect(0, 0, docWidth, docHeight);
  }

  ctx.imageSmoothingEnabled = false;

  for (const layer of layers) {
    if (
      !layer.visible ||
      layer.kind === "adjustment" ||
      excluded.has(layer.id)
    ) {
      continue;
    }
    const content = contentsByLayerId[layer.id];
    if (!content) continue;

    const img = await loadCachedImage(content.dataUrl);
    drawLayerOnCanvas(
      ctx,
      img,
      content,
      Math.max(0, Math.min(1, layer.opacity / 100))
    );
  }
}

/** Paint visible layers onto a canvas for crisp pixel-mode display. */
export async function paintStudioLayersOnCanvas(
  ctx: CanvasRenderingContext2D,
  docWidth: number,
  docHeight: number,
  layers: StudioLayer[],
  contentsByLayerId: StudioLayerContentById,
  excludeLayerId?: string | null
): Promise<void> {
  const excluded = excludeLayerId ? new Set([excludeLayerId]) : new Set<string>();
  await paintStudioLayerStack(
    ctx,
    docWidth,
    docHeight,
    layers,
    contentsByLayerId,
    excluded,
    "canvas"
  );
}

export async function compositeStudioLayers(
  docWidth: number,
  docHeight: number,
  mimeType: string,
  layers: StudioLayer[],
  contentsByLayerId: StudioLayerContentById,
  excludeLayerIds?: ReadonlySet<string> | readonly string[]
): Promise<{ dataUrl: string; width: number; height: number }> {
  const excluded =
    excludeLayerIds instanceof Set
      ? excludeLayerIds
      : new Set(excludeLayerIds ?? []);
  const canvas = document.createElement("canvas");
  canvas.width = docWidth;
  canvas.height = docHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not composite layers");
  }

  await paintStudioLayerStack(
    ctx,
    docWidth,
    docHeight,
    layers,
    contentsByLayerId,
    excluded,
    supportsTransparency(mimeType) ? "clear" : "white"
  );

  const output = outputMime(mimeType);
  const quality = output === "image/jpeg" ? 0.92 : undefined;

  return {
    dataUrl: canvas.toDataURL(output, quality),
    width: docWidth,
    height: docHeight,
  };
}

export function nextDrawingLayerName(layers: StudioLayer[]): string {
  const used = new Set(layers.map((layer) => layer.name));
  let index = 1;
  while (used.has(`Draw ${index}`)) {
    index += 1;
  }
  return `Draw ${index}`;
}

export function nextPastedLayerName(layers: StudioLayer[]): string {
  const used = new Set(layers.map((layer) => layer.name));
  let index = 1;
  while (used.has(`Paste ${index}`)) {
    index += 1;
  }
  return `Paste ${index}`;
}

export function parseStudioLayerContent(value: unknown): StudioLayerContent | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.dataUrl !== "string" ||
    typeof record.width !== "number" ||
    typeof record.height !== "number" ||
    typeof record.offsetX !== "number" ||
    typeof record.offsetY !== "number"
  ) {
    return null;
  }
  return {
    dataUrl: record.dataUrl,
    width: record.width,
    height: record.height,
    offsetX: record.offsetX,
    offsetY: record.offsetY,
    rotationDeg:
      typeof record.rotationDeg === "number" ? record.rotationDeg : 0,
  };
}
