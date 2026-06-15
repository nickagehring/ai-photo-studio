import type {
  GameArtStyle,
  GameAssetKind,
  GameViewMode,
} from "@/lib/ai/gameAssetOptions";

export const PIXEL_PRESETS = [16, 32, 64, 128, 256, 512, 1024] as const;

export type PixelPreset = (typeof PIXEL_PRESETS)[number];

export function isPixelPreset(value: unknown): value is PixelPreset {
  return (
    typeof value === "number" &&
    (PIXEL_PRESETS as readonly number[]).includes(value)
  );
}

export type GenerateImageRequest = {
  prompt: string;
  preset?: PixelPreset;
  assetKind?: GameAssetKind;
  viewMode?: GameViewMode;
  artStyle?: GameArtStyle;
};

export type GenerateImageResponse = {
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
};

export type GenerateImageErrorResponse = {
  error: string;
};
