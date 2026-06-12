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

export function defaultLayersForImage(imageName: string): StudioLayer[] {
  return [createBackgroundLayer(imageName || "Background")];
}
