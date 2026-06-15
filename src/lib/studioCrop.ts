export type StudioCropRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CropHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export const STUDIO_CROP_MIN_PX = 8;

export function defaultStudioCropRect(
  worldWidth: number,
  worldHeight: number
): StudioCropRect {
  return { x: 0, y: 0, width: worldWidth, height: worldHeight };
}

export function clampStudioCropRect(
  rect: StudioCropRect,
  worldWidth: number,
  worldHeight: number,
  minSize = STUDIO_CROP_MIN_PX
): StudioCropRect {
  const width = Math.max(minSize, Math.min(rect.width, worldWidth));
  const height = Math.max(minSize, Math.min(rect.height, worldHeight));
  const x = Math.max(0, Math.min(rect.x, worldWidth - width));
  const y = Math.max(0, Math.min(rect.y, worldHeight - height));
  return { x, y, width, height };
}

export function applyCropResize(
  start: StudioCropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  worldWidth: number,
  worldHeight: number,
  minSize = STUDIO_CROP_MIN_PX
): StudioCropRect {
  let { x, y, width, height } = start;

  if (handle.includes("e")) width = Math.max(minSize, start.width + dx);
  if (handle.includes("w")) {
    width = Math.max(minSize, start.width - dx);
    x = start.x + (start.width - width);
  }
  if (handle.includes("s")) height = Math.max(minSize, start.height + dy);
  if (handle.includes("n")) {
    height = Math.max(minSize, start.height - dy);
    y = start.y + (start.height - height);
  }

  return clampStudioCropRect({ x, y, width, height }, worldWidth, worldHeight, minSize);
}

export function moveStudioCropRect(
  start: StudioCropRect,
  dx: number,
  dy: number,
  worldWidth: number,
  worldHeight: number
): StudioCropRect {
  return clampStudioCropRect(
    {
      ...start,
      x: start.x + dx,
      y: start.y + dy,
    },
    worldWidth,
    worldHeight
  );
}

export function displayPointToWorld(
  displayX: number,
  displayY: number,
  renderScale: number
): { x: number; y: number } {
  const scale = renderScale > 0 ? renderScale : 1;
  return { x: displayX / scale, y: displayY / scale };
}

export function applyStudioCrop(
  dataUrl: string,
  crop: StudioCropRect,
  mimeType: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const x = Math.max(0, Math.round(crop.x));
      const y = Math.max(0, Math.round(crop.y));
      const width = Math.max(1, Math.round(crop.width));
      const height = Math.max(1, Math.round(crop.height));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not create crop canvas"));
        return;
      }
      ctx.drawImage(img, x, y, width, height, 0, 0, width, height);
      const outputMime =
        mimeType === "image/jpeg" || mimeType === "image/jpg"
          ? "image/jpeg"
          : mimeType === "image/webp"
            ? "image/webp"
            : "image/png";
      const quality = outputMime === "image/jpeg" ? 0.92 : undefined;
      resolve({
        dataUrl: canvas.toDataURL(outputMime, quality),
        width,
        height,
      });
    };
    img.onerror = () => reject(new Error("Could not load image for crop"));
    img.src = dataUrl;
  });
}
