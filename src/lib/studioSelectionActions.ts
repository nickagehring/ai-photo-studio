import { applyStudioCrop } from "@/lib/studioCrop";
import type { SelectionMask } from "@/lib/studioSelectionModel";
import { selectionBounds } from "@/lib/studioSelectionModel";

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
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = dataUrl;
  });
}

export function invertSelectionMask(mask: SelectionMask): SelectionMask {
  const inverted = mask.slice();
  for (let i = 0; i < inverted.length; i += 1) {
    inverted[i] = inverted[i]! > 0 ? 0 : 255;
  }
  return inverted;
}

export async function cropImageToSelectionBounds(
  dataUrl: string,
  mask: SelectionMask,
  imageWidth: number,
  imageHeight: number,
  mimeType: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const bounds = selectionBounds(mask, imageWidth, imageHeight);
  if (!bounds) {
    throw new Error("Nothing is selected");
  }
  return applyStudioCrop(dataUrl, bounds, mimeType);
}

export async function deleteSelectedPixels(
  dataUrl: string,
  mask: SelectionMask,
  imageWidth: number,
  imageHeight: number,
  mimeType: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = imageWidth;
  canvas.height = imageHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not edit image");
  }

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, imageWidth, imageHeight);
  const data = imageData.data;
  const transparent = supportsTransparency(mimeType);

  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]! === 0) continue;
    const offset = i * 4;
    if (transparent) {
      data[offset + 3] = 0;
    } else {
      data[offset] = 255;
      data[offset + 1] = 255;
      data[offset + 2] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  const output = outputMime(mimeType);
  const quality = output === "image/jpeg" ? 0.92 : undefined;
  return {
    dataUrl: canvas.toDataURL(output, quality),
    width: imageWidth,
    height: imageHeight,
  };
}
