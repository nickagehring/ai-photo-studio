import type { StudioImage } from "@/components/studio/ImageSidebar";

import type { StudioLayerContentById } from "@/lib/studioLayerContent";
import type { StudioLayer } from "@/lib/studioLayerModel";

export type ImageEditSnapshot = Pick<
  import("@/components/studio/ImageSidebar").StudioImage,
  "dataUrl" | "width" | "height"
> & {
  layers?: StudioLayer[];
  layerContent?: StudioLayerContentById;
};

export type ImageEditHistory = {
  past: ImageEditSnapshot[];
  future: ImageEditSnapshot[];
};

export const MAX_IMAGE_EDIT_HISTORY = 30;

export function createImageEditHistory(): ImageEditHistory {
  return { past: [], future: [] };
}

export function imageEditSnapshotsEqual(
  a: ImageEditSnapshot,
  b: ImageEditSnapshot
): boolean {
  return (
    a.dataUrl === b.dataUrl &&
    a.width === b.width &&
    a.height === b.height
  );
}

export function imageToEditSnapshot(
  image: StudioImage,
  layers?: StudioLayer[],
  layerContent?: StudioLayerContentById
): ImageEditSnapshot {
  return {
    dataUrl: image.dataUrl,
    width: image.width,
    height: image.height,
    layers: layers ? layers.map((layer) => ({ ...layer })) : undefined,
    layerContent: layerContent
      ? Object.fromEntries(
          Object.entries(layerContent).map(([id, content]) => [
            id,
            { ...content },
          ])
        )
      : undefined,
  };
}

export function pushImageEditHistory(
  history: ImageEditHistory,
  snapshot: ImageEditSnapshot
): ImageEditHistory {
  const past = [...history.past, snapshot].slice(-MAX_IMAGE_EDIT_HISTORY);
  return { past, future: [] };
}

export function canUndoImageEdit(history: ImageEditHistory): boolean {
  return history.past.length > 0;
}

export function canRedoImageEdit(history: ImageEditHistory): boolean {
  return history.future.length > 0;
}

export function undoImageEdit(
  history: ImageEditHistory,
  current: ImageEditSnapshot
): { history: ImageEditHistory; snapshot: ImageEditSnapshot | null } {
  if (!canUndoImageEdit(history)) {
    return { history, snapshot: null };
  }

  const past = [...history.past];
  const snapshot = past.pop()!;
  return {
    history: {
      past,
      future: [current, ...history.future],
    },
    snapshot,
  };
}

export function redoImageEdit(
  history: ImageEditHistory,
  current: ImageEditSnapshot
): { history: ImageEditHistory; snapshot: ImageEditSnapshot | null } {
  if (!canRedoImageEdit(history)) {
    return { history, snapshot: null };
  }

  const future = [...history.future];
  const snapshot = future.shift()!;
  return {
    history: {
      past: [...history.past, current],
      future,
    },
    snapshot,
  };
}
