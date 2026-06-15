import sharp from "sharp";

const MAX_STUDIO_BYTES = 8 * 1024 * 1024;

export async function resizeImageNearestNeighbor(
  input: Buffer,
  width: number,
  height: number
): Promise<Buffer> {
  return sharp(input)
    .resize(width, height, { kernel: sharp.kernel.nearest })
    .png()
    .toBuffer();
}

export async function resizeImageSmooth(
  input: Buffer,
  width: number,
  height: number
): Promise<Buffer> {
  return sharp(input).resize(width, height).png().toBuffer();
}

export function bufferToDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

export function assertWithinStudioSizeLimit(buffer: Buffer): void {
  if (buffer.length > MAX_STUDIO_BYTES) {
    throw new Error("Generated image is too large for the studio (max 8MB)");
  }
}
