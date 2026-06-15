export type HueSaturationValues = {
  hue: number;
  saturation: number;
};

export type VibranceValues = {
  amount: number;
};

export type SharpenValues = {
  amount: number;
};

export const DEFAULT_HUE_SATURATION: HueSaturationValues = {
  hue: 0,
  saturation: 0,
};

export const DEFAULT_VIBRANCE: VibranceValues = {
  amount: 0,
};

export const DEFAULT_SHARPEN: SharpenValues = {
  amount: 0,
};

export const ADJUSTMENTS_TOOL_ID = "adjustments" as const;

export type StudioAdjustmentToolId = typeof ADJUSTMENTS_TOOL_ID;

export type StudioAdjustmentValues = {
  hueSaturation: HueSaturationValues;
  vibrance: VibranceValues;
  sharpen: SharpenValues;
};

export const DEFAULT_ADJUSTMENT_VALUES: StudioAdjustmentValues = {
  hueSaturation: DEFAULT_HUE_SATURATION,
  vibrance: DEFAULT_VIBRANCE,
  sharpen: DEFAULT_SHARPEN,
};

const LEGACY_ADJUSTMENT_TOOL_IDS = new Set([
  "hue-saturation",
  "vibrance",
  "sharpen",
]);

export function normalizeActiveToolId(toolId: string | null): string | null {
  if (!toolId) return null;
  return LEGACY_ADJUSTMENT_TOOL_IDS.has(toolId)
    ? ADJUSTMENTS_TOOL_ID
    : toolId;
}

export function isAdjustmentsToolId(
  toolId: string | null
): toolId is StudioAdjustmentToolId {
  return toolId === ADJUSTMENTS_TOOL_ID;
}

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

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgbToHsl(
  r: number,
  g: number,
  b: number
): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return [h * 360, s * 100, l * 100];
}

function hslToRgb(
  h: number,
  s: number,
  l: number
): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const gray = clampByte(ln * 255);
    return [gray, gray, gray];
  }

  const hueToRgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return [
    clampByte(hueToRgb(p, q, hn + 1 / 3) * 255),
    clampByte(hueToRgb(p, q, hn) * 255),
    clampByte(hueToRgb(p, q, hn - 1 / 3) * 255),
  ];
}

function applyHueSaturationToImageData(
  imageData: ImageData,
  hueDegrees: number,
  saturationDelta: number
) {
  const data = imageData.data;
  const satMultiplier = 1 + saturationDelta / 100;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]!;
    if (alpha === 0) continue;

    const [h, s, l] = rgbToHsl(data[i]!, data[i + 1]!, data[i + 2]!);
    const nextH = h + hueDegrees;
    const nextS = Math.max(0, Math.min(100, s * satMultiplier));
    const [r, g, b] = hslToRgb(nextH, nextS, l);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

function applyVibranceToImageData(imageData: ImageData, amount: number) {
  const data = imageData.data;
  const strength = amount / 100;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]!;
    if (alpha === 0) continue;

    let r = data[i]!;
    let g = data[i + 1]!;
    let b = data[i + 2]!;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    const boost = strength * (1 - sat) * (1 - sat);
    const avg = (r + g + b) / 3;

    data[i] = clampByte(r + (r - avg) * boost);
    data[i + 1] = clampByte(g + (g - avg) * boost);
    data[i + 2] = clampByte(b + (b - avg) * boost);
  }
}

function boxBlurChannel(
  source: Float32Array,
  target: Float32Array,
  width: number,
  height: number,
  horizontal: boolean
) {
  const radius = 1;
  const size = radius * 2 + 1;

  if (horizontal) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let sum = 0;
        for (let k = -radius; k <= radius; k += 1) {
          const sx = Math.max(0, Math.min(width - 1, x + k));
          sum += source[y * width + sx]!;
        }
        target[y * width + x] = sum / size;
      }
    }
    return;
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let k = -radius; k <= radius; k += 1) {
        const sy = Math.max(0, Math.min(height - 1, y + k));
        sum += source[sy * width + x]!;
      }
      target[y * width + x] = sum / size;
    }
  }
}

function applySharpenToImageData(imageData: ImageData, amount: number) {
  const { width, height, data } = imageData;
  const strength = amount / 50;
  if (strength <= 0) return;

  const channels = 3;
  const blurred = new Float32Array(width * height * channels);
  const temp = new Float32Array(width * height);
  const channelBlur = new Float32Array(width * height);

  for (let channel = 0; channel < channels; channel += 1) {
    const source = new Float32Array(width * height);
    for (let i = 0; i < width * height; i += 1) {
      source[i] = data[i * 4 + channel]!;
    }

    boxBlurChannel(source, temp, width, height, true);
    boxBlurChannel(temp, channelBlur, width, height, false);
    for (let i = 0; i < width * height; i += 1) {
      blurred[i * channels + channel] = channelBlur[i]!;
    }
  }

  for (let i = 0; i < width * height; i += 1) {
    const base = i * 4;
    for (let channel = 0; channel < channels; channel += 1) {
      const original = data[base + channel]!;
      const blur = blurred[i * channels + channel]!;
      data[base + channel] = clampByte(original + strength * (original - blur));
    }
  }
}

async function processImage(
  dataUrl: string,
  mimeType: string,
  mutate: (imageData: ImageData) => void
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(dataUrl);
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create adjustment canvas");
  }

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);
  mutate(imageData);
  ctx.putImageData(imageData, 0, 0);

  const output = outputMime(mimeType);
  const quality = output === "image/jpeg" ? 0.92 : undefined;
  return {
    dataUrl: canvas.toDataURL(output, quality),
    width,
    height,
  };
}

export function hueSaturationCssFilter(
  hue: number,
  saturation: number
): string {
  return `hue-rotate(${hue}deg) saturate(${100 + saturation}%)`;
}

export function hasHueSaturationChanges(values: HueSaturationValues): boolean {
  return values.hue !== 0 || values.saturation !== 0;
}

export function hasVibranceChanges(values: VibranceValues): boolean {
  return values.amount !== 0;
}

export function hasSharpenChanges(values: SharpenValues): boolean {
  return values.amount !== 0;
}

export function hasAdjustmentChanges(values: StudioAdjustmentValues): boolean {
  return (
    hasHueSaturationChanges(values.hueSaturation) ||
    hasVibranceChanges(values.vibrance) ||
    hasSharpenChanges(values.sharpen)
  );
}

function applyAdjustmentsToImageData(
  imageData: ImageData,
  values: StudioAdjustmentValues
) {
  if (hasHueSaturationChanges(values.hueSaturation)) {
    applyHueSaturationToImageData(
      imageData,
      values.hueSaturation.hue,
      values.hueSaturation.saturation
    );
  }
  if (hasVibranceChanges(values.vibrance)) {
    applyVibranceToImageData(imageData, values.vibrance.amount);
  }
  if (hasSharpenChanges(values.sharpen)) {
    applySharpenToImageData(imageData, values.sharpen.amount);
  }
}

export async function applyAdjustments(
  dataUrl: string,
  values: StudioAdjustmentValues,
  mimeType: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  return processImage(dataUrl, mimeType, (imageData) => {
    applyAdjustmentsToImageData(imageData, values);
  });
}

export async function previewAdjustments(
  dataUrl: string,
  values: StudioAdjustmentValues,
  mimeType: string
): Promise<string> {
  const result = await applyAdjustments(dataUrl, values, mimeType);
  return result.dataUrl;
}
