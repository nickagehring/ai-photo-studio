import type { StudioImage } from "@/components/studio/ImageSidebar";
import { AUTO_OUTPUT_PRESET } from "@/lib/ai/gameAssetOptions";
import { createEmptyLayerDataUrl } from "@/lib/studioDrawOps";
import { createStudioImageId } from "@/lib/studioImageFromData";

export function createBlankStudioImage(
  name: string,
  size: number = AUTO_OUTPUT_PRESET
): StudioImage {
  const dimension = Math.max(1, Math.round(size));
  return {
    id: createStudioImageId(),
    name,
    dataUrl: createEmptyLayerDataUrl(dimension, dimension),
    width: dimension,
    height: dimension,
    mimeType: "image/png",
    source: "blank",
  };
}

export function isBlankStudioImage(image: StudioImage | null | undefined): boolean {
  return image?.source === "blank";
}
