import { createRectMask } from "@/lib/studioSelectionOps";
import type { SelectionBounds, SelectionMask } from "@/lib/studioSelectionModel";
import { selectionBounds } from "@/lib/studioSelectionModel";

export type StudioClipboardImage = {
  dataUrl: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
};

export type PasteOntoImageResult = {
  dataUrl: string;
  width: number;
  height: number;
  pastedBounds: SelectionBounds;
  pastedMask: SelectionMask;
};

function outputMime(mimeType: string): string {
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    return "image/jpeg";
  }
  if (mimeType === "image/webp") {
    return "image/webp";
  }
  return "image/png";
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = dataUrl;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read clipboard image"));
    reader.readAsDataURL(blob);
  });
}

export async function buildClipboardFromSelection(
  dataUrl: string,
  mask: SelectionMask,
  imageWidth: number,
  imageHeight: number
): Promise<StudioClipboardImage> {
  const bounds = selectionBounds(mask, imageWidth, imageHeight);
  if (!bounds) {
    throw new Error("Nothing is selected");
  }

  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = bounds.width;
  canvas.height = bounds.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not copy selection");
  }

  ctx.clearRect(0, 0, bounds.width, bounds.height);
  ctx.drawImage(
    img,
    bounds.x,
    bounds.y,
    bounds.width,
    bounds.height,
    0,
    0,
    bounds.width,
    bounds.height
  );

  const imageData = ctx.getImageData(0, 0, bounds.width, bounds.height);
  const data = imageData.data;
  for (let y = 0; y < bounds.height; y += 1) {
    for (let x = 0; x < bounds.width; x += 1) {
      const sourceIndex = (bounds.y + y) * imageWidth + (bounds.x + x);
      const targetOffset = (y * bounds.width + x) * 4;
      if (mask[sourceIndex]! === 0) {
        data[targetOffset + 3] = 0;
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: bounds.width,
    height: bounds.height,
    offsetX: bounds.x,
    offsetY: bounds.y,
  };
}

export function buildClipboardFromImage(image: {
  dataUrl: string;
  width: number;
  height: number;
}): StudioClipboardImage {
  return {
    dataUrl: image.dataUrl,
    width: image.width,
    height: image.height,
    offsetX: 0,
    offsetY: 0,
  };
}

export function buildClipboardFromLayerContent(content: {
  dataUrl: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}): StudioClipboardImage {
  return {
    dataUrl: content.dataUrl,
    width: content.width,
    height: content.height,
    offsetX: content.offsetX,
    offsetY: content.offsetY,
  };
}

export async function writeClipboardToSystem(
  clipboard: StudioClipboardImage
): Promise<void> {
  const blob = await fetch(clipboard.dataUrl).then((response) => response.blob());
  if (!navigator.clipboard?.write) {
    return;
  }
  await navigator.clipboard.write([
    new ClipboardItem({
      "image/png": blob,
    }),
  ]);
}

export async function readClipboardImageFromSystem(): Promise<StudioClipboardImage | null> {
  if (!navigator.clipboard?.read) return null;

  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find((entry) => entry.startsWith("image/"));
    if (!type) continue;
    const blob = await item.getType(type);
    const dataUrl = await blobToDataUrl(blob);
    const img = await loadImage(dataUrl);
    return {
      dataUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      offsetX: 0,
      offsetY: 0,
    };
  }
  return null;
}

export async function pasteClipboardOntoImage(
  baseDataUrl: string,
  baseWidth: number,
  baseHeight: number,
  mimeType: string,
  clipboard: StudioClipboardImage,
  offsetX: number,
  offsetY: number
): Promise<PasteOntoImageResult> {
  const baseImg = await loadImage(baseDataUrl);
  const pasteImg = await loadImage(clipboard.dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = baseWidth;
  canvas.height = baseHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not paste onto image");
  }

  ctx.drawImage(baseImg, 0, 0);
  ctx.drawImage(pasteImg, offsetX, offsetY);

  const visibleX = Math.max(0, offsetX);
  const visibleY = Math.max(0, offsetY);
  const visibleRight = Math.min(baseWidth, offsetX + clipboard.width);
  const visibleBottom = Math.min(baseHeight, offsetY + clipboard.height);
  const pastedBounds: SelectionBounds = {
    x: visibleX,
    y: visibleY,
    width: Math.max(0, visibleRight - visibleX),
    height: Math.max(0, visibleBottom - visibleY),
  };

  if (pastedBounds.width === 0 || pastedBounds.height === 0) {
    throw new Error("Pasted content is outside the image");
  }

  const output = outputMime(mimeType);
  const quality = output === "image/jpeg" ? 0.92 : undefined;

  return {
    dataUrl: canvas.toDataURL(output, quality),
    width: baseWidth,
    height: baseHeight,
    pastedBounds,
    pastedMask: createRectMask(baseWidth, baseHeight, pastedBounds),
  };
}

/** @deprecated Use buildClipboardFromSelection + writeClipboardToSystem */
export async function copySelectionToClipboard(
  dataUrl: string,
  mask: SelectionMask,
  imageWidth: number,
  imageHeight: number
): Promise<StudioClipboardImage> {
  const clipboard = await buildClipboardFromSelection(
    dataUrl,
    mask,
    imageWidth,
    imageHeight
  );
  await writeClipboardToSystem(clipboard);
  return clipboard;
}
