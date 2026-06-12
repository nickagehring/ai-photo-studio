const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export interface ParsedStudioImageFile {
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function loadImageSize(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Invalid image"));
    img.src = dataUrl;
  });
}

export async function fileToStudioImage(file: File): Promise<ParsedStudioImageFile> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Choose a PNG, JPEG, WebP, or GIF image");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image must be under 8MB");
  }

  const dataUrl = await readFileAsDataUrl(file);
  const { width, height } = await loadImageSize(dataUrl);
  const baseName = file.name.replace(/\.[^.]+$/, "").trim() || "Image";

  return {
    name: baseName,
    dataUrl,
    width,
    height,
    mimeType: file.type,
  };
}
