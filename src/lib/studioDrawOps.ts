export type WorldPoint = { x: number; y: number };

function distanceBetween(a: WorldPoint, b: WorldPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createEmptyLayerDataUrl(width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas.toDataURL("image/png");
}

export function imageDataToDataUrl(
  imageData: ImageData,
  mimeType = "image/png"
): string {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not export image data");
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL(mimeType);
}

export function paintBrushStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  brushSize: number,
  color: string,
  opacity: number
): void {
  const radius = Math.max(0.5, brushSize / 2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintEraserStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  brushSize: number,
  opacity: number
): void {
  const radius = Math.max(0.5, brushSize / 2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintBrushStroke(
  ctx: CanvasRenderingContext2D,
  from: WorldPoint,
  to: WorldPoint,
  brushSize: number,
  color: string,
  opacity: number
): void {
  const dist = distanceBetween(from, to);
  const step = Math.max(1, brushSize / 4);
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    paintBrushStamp(
      ctx,
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t,
      brushSize,
      color,
      opacity
    );
  }
}

export function paintEraserStroke(
  ctx: CanvasRenderingContext2D,
  from: WorldPoint,
  to: WorldPoint,
  brushSize: number,
  opacity: number
): void {
  const dist = distanceBetween(from, to);
  const step = Math.max(1, brushSize / 4);
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    paintEraserStamp(
      ctx,
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t,
      brushSize,
      opacity
    );
  }
}

export function paintCloneStamp(
  ctx: CanvasRenderingContext2D,
  sourceCtx: CanvasRenderingContext2D,
  destX: number,
  destY: number,
  sourceX: number,
  sourceY: number,
  brushSize: number,
  opacity: number,
  hardness: number
): void {
  const radius = Math.max(0.5, brushSize / 2);
  const diameter = Math.max(2, Math.ceil(brushSize));
  const half = diameter / 2;
  const sx = Math.round(sourceX - half);
  const sy = Math.round(sourceY - half);
  const dx = Math.round(destX - half);
  const dy = Math.round(destY - half);

  const sw = sourceCtx.canvas.width;
  const sh = sourceCtx.canvas.height;
  const dw = ctx.canvas.width;
  const dh = ctx.canvas.height;

  if (
    sx < 0 ||
    sy < 0 ||
    sx + diameter > sw ||
    sy + diameter > sh ||
    dx < 0 ||
    dy < 0 ||
    dx + diameter > dw ||
    dy + diameter > dh
  ) {
    return;
  }

  const patch = sourceCtx.getImageData(sx, sy, diameter, diameter);
  ctx.save();
  ctx.globalAlpha =
    Math.max(0, Math.min(1, opacity / 100)) *
    (hardness >= 99 ? 1 : 0.45 + hardness / 180);
  ctx.globalCompositeOperation = "source-over";
  ctx.putImageData(patch, dx, dy);
  ctx.restore();
}

export function paintCloneStroke(
  ctx: CanvasRenderingContext2D,
  sourceCtx: CanvasRenderingContext2D,
  from: WorldPoint,
  to: WorldPoint,
  cloneSource: WorldPoint,
  strokeStart: WorldPoint,
  brushSize: number,
  opacity: number,
  hardness: number
): void {
  const dist = distanceBetween(from, to);
  const step = Math.max(1, brushSize / 4);
  const steps = Math.max(1, Math.ceil(dist / step));
  const offsetX = strokeStart.x - cloneSource.x;
  const offsetY = strokeStart.y - cloneSource.y;

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    paintCloneStamp(
      ctx,
      sourceCtx,
      x,
      y,
      x - offsetX,
      y - offsetY,
      brushSize,
      opacity,
      hardness
    );
  }
}

export function loadDrawImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load drawing layer"));
    img.src = dataUrl;
  });
}

export function canvasFromImageData(imageData: ImageData): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create canvas");
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
