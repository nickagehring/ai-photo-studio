export type StudioLayerKind = "image" | "adjustment" | "drawing";

export interface StudioLayer {
  id: string;
  name: string;
  kind: StudioLayerKind;
  visible: boolean;
  locked: boolean;
  opacity: number;
}

export function createBackgroundLayer(name = "Background"): StudioLayer {
  return {
    id: `layer-${Date.now()}`,
    name,
    kind: "image",
    visible: true,
    locked: false,
    opacity: 100,
  };
}

export function createPastedLayer(name: string): StudioLayer {
  return {
    id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    kind: "image",
    visible: true,
    locked: false,
    opacity: 100,
  };
}

export function createDrawingLayer(name: string): StudioLayer {
  return {
    id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    kind: "drawing",
    visible: true,
    locked: false,
    opacity: 100,
  };
}

export function isDrawingLayer(layer: StudioLayer | null | undefined): boolean {
  return layer?.kind === "drawing";
}

export function defaultLayersForImage(imageName: string): StudioLayer[] {
  return [createBackgroundLayer(imageName || "Background")];
}

/** Layers after the background can be repositioned on the canvas. */
export function isMovableLayer(
  layers: StudioLayer[],
  layerId: string | null
): boolean {
  if (!layerId) return false;
  const index = layers.findIndex((layer) => layer.id === layerId);
  return index > 0;
}
