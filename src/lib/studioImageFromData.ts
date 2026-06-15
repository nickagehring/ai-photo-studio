import type { StudioImage } from "@/components/studio/ImageSidebar";
import type { GameArtStyle, GameAssetKind, GameViewMode } from "@/lib/ai/gameAssetOptions";
import type { PixelPreset } from "@/lib/ai/types";
import type { ParsedStudioImageFile } from "@/lib/studioImageUpload";

export function createStudioImageId(): string {
  return `image-${Date.now()}`;
}

export function createStudioImageFromParsed(
  parsed: ParsedStudioImageFile,
  options: {
    name: string;
    id?: string;
    profile?: StudioImage["profile"];
    pixelPreset?: PixelPreset;
    gameAssetKind?: GameAssetKind;
    gameViewMode?: GameViewMode;
    gameArtStyle?: GameArtStyle;
    source?: StudioImage["source"];
  }
): StudioImage {
  return {
    id: options.id ?? createStudioImageId(),
    name: options.name,
    dataUrl: parsed.dataUrl,
    width: parsed.width,
    height: parsed.height,
    mimeType: parsed.mimeType,
    profile: options.profile,
    pixelPreset: options.pixelPreset,
    gameAssetKind: options.gameAssetKind,
    gameViewMode: options.gameViewMode,
    gameArtStyle: options.gameArtStyle,
    source: options.source,
  };
}
