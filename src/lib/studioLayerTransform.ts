import type { CSSProperties } from "react";
import type { StudioLayerContent } from "@/lib/studioLayerContent";
import type { StudioLayer } from "@/lib/studioLayerModel";

export type LayerResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export type LayerTransformState = Pick<
  StudioLayerContent,
  "offsetX" | "offsetY" | "width" | "height" | "rotationDeg"
>;

const MIN_LAYER_SIZE = 8;

export function layerRotationDeg(content: StudioLayerContent): number {
  return content.rotationDeg ?? 0;
}

export function layerCenter(content: LayerTransformState): { x: number; y: number } {
  return {
    x: content.offsetX + content.width / 2,
    y: content.offsetY + content.height / 2,
  };
}

export function worldDeltaToLocal(
  dx: number,
  dy: number,
  rotationDeg: number
): { x: number; y: number } {
  const rad = (-rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

export function pointerAngleDeg(
  centerX: number,
  centerY: number,
  pointerX: number,
  pointerY: number
): number {
  return (Math.atan2(pointerY - centerY, pointerX - centerX) * 180) / Math.PI;
}

export function moveLayerTransform(
  start: LayerTransformState,
  worldDeltaX: number,
  worldDeltaY: number
): LayerTransformState {
  return {
    ...start,
    offsetX: Math.round(start.offsetX + worldDeltaX),
    offsetY: Math.round(start.offsetY + worldDeltaY),
  };
}

export function rotateLayerTransform(
  start: LayerTransformState,
  centerX: number,
  centerY: number,
  startAngleDeg: number,
  currentAngleDeg: number
): LayerTransformState {
  return {
    ...start,
    rotationDeg: Math.round(start.rotationDeg + (currentAngleDeg - startAngleDeg)),
  };
}

export function resizeLayerTransform(
  start: LayerTransformState,
  handle: LayerResizeHandle,
  localDeltaX: number,
  localDeltaY: number,
  constrainAspect = false
): LayerTransformState {
  let x = start.offsetX;
  let y = start.offsetY;
  let w = start.width;
  let h = start.height;
  const aspect = start.width / Math.max(start.height, 1);

  if (handle.includes("e")) w += localDeltaX;
  if (handle.includes("s")) h += localDeltaY;
  if (handle.includes("w")) {
    x += localDeltaX;
    w -= localDeltaX;
  }
  if (handle.includes("n")) {
    y += localDeltaY;
    h -= localDeltaY;
  }

  w = Math.max(MIN_LAYER_SIZE, w);
  h = Math.max(MIN_LAYER_SIZE, h);

  if (handle.includes("w")) {
    x = start.offsetX + start.width - w;
  }
  if (handle.includes("n")) {
    y = start.offsetY + start.height - h;
  }

  if (constrainAspect) {
    if (handle === "e" || handle === "w") {
      h = w / aspect;
      if (handle.includes("n")) y = start.offsetY + start.height - h;
    } else if (handle === "n" || handle === "s") {
      w = h * aspect;
      if (handle.includes("w")) x = start.offsetX + start.width - w;
    } else {
      const dominant = Math.abs(localDeltaX) >= Math.abs(localDeltaY);
      if (dominant) {
        h = w / aspect;
        if (handle.includes("n")) y = start.offsetY + start.height - h;
        if (handle.includes("w")) x = start.offsetX + start.width - w;
      } else {
        w = h * aspect;
        if (handle.includes("w")) x = start.offsetX + start.width - w;
        if (handle.includes("n")) y = start.offsetY + start.height - h;
      }
    }
    w = Math.max(MIN_LAYER_SIZE, w);
    h = Math.max(MIN_LAYER_SIZE, h);
  }

  return {
    offsetX: Math.round(x),
    offsetY: Math.round(y),
    width: Math.round(w),
    height: Math.round(h),
    rotationDeg: start.rotationDeg,
  };
}

export function drawLayerOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  content: StudioLayerContent,
  opacity: number
): void {
  const rotationDeg = layerRotationDeg(content);
  const cx = content.offsetX + content.width / 2;
  const cy = content.offsetY + content.height / 2;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.drawImage(
    img,
    -content.width / 2,
    -content.height / 2,
    content.width,
    content.height
  );
  ctx.restore();
}

export function layerDisplayStyle(
  content: StudioLayerContent,
  opacity: number,
  pixelMode: boolean
): CSSProperties {
  const cx = content.offsetX + content.width / 2;
  const cy = content.offsetY + content.height / 2;
  const rotationDeg = layerRotationDeg(content);

  return {
    position: "absolute",
    left: cx,
    top: cy,
    width: content.width,
    height: content.height,
    opacity: Math.max(0, Math.min(1, opacity)),
    transform: `translate(-50%, -50%) rotate(${rotationDeg}deg)`,
    imageRendering: pixelMode ? "pixelated" : "auto",
  };
}

export function hitTestLayerAtPoint(
  worldX: number,
  worldY: number,
  content: StudioLayerContent
): boolean {
  const rotationDeg = layerRotationDeg(content);
  const cx = content.offsetX + content.width / 2;
  const cy = content.offsetY + content.height / 2;
  const local = worldDeltaToLocal(worldX - cx, worldY - cy, rotationDeg);
  return (
    Math.abs(local.x) <= content.width / 2 &&
    Math.abs(local.y) <= content.height / 2
  );
}

export function findTopmostMovableLayerAtPoint(
  layers: StudioLayer[],
  contentsByLayerId: Record<string, StudioLayerContent>,
  worldX: number,
  worldY: number
): string | null {
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i]!;
    if (!layer.visible || layer.locked || layer.kind !== "image") continue;
    if (i === 0) continue;
    const content = contentsByLayerId[layer.id];
    if (!content) continue;
    if (hitTestLayerAtPoint(worldX, worldY, content)) {
      return layer.id;
    }
  }
  return null;
}

/** Topmost pasted or drawing layer at a point (excludes background). */
export function findTopmostDeletableLayerAtPoint(
  layers: StudioLayer[],
  contentsByLayerId: Record<string, StudioLayerContent>,
  worldX: number,
  worldY: number
): string | null {
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i]!;
    if (i === 0) continue;
    if (!layer.visible || layer.locked) continue;
    if (layer.kind !== "image" && layer.kind !== "drawing") continue;
    const content = contentsByLayerId[layer.id];
    if (!content) continue;
    if (hitTestLayerAtPoint(worldX, worldY, content)) {
      return layer.id;
    }
  }
  return null;
}
