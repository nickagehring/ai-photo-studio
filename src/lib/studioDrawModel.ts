import type { StudioDrawToolId } from "@/lib/studioDrawTools";

export type StudioDrawSettings = {
  brushSize: number;
  opacity: number;
  color: string;
  hardness: number;
  prompt: string;
  /** When false (default), eraser deletes whole layers on click. */
  eraserPixelMode: boolean;
};

export const DEFAULT_DRAW_SETTINGS: StudioDrawSettings = {
  brushSize: 24,
  opacity: 100,
  color: "#000000",
  hardness: 50,
  prompt: "",
  eraserPixelMode: false,
};

export function defaultDrawSettingsForTool(
  toolId: StudioDrawToolId
): StudioDrawSettings {
  switch (toolId) {
    case "brush":
      return { ...DEFAULT_DRAW_SETTINGS };
    case "eraser":
      return {
        ...DEFAULT_DRAW_SETTINGS,
        brushSize: 32,
        opacity: 100,
        eraserPixelMode: false,
      };
    case "clone-stamp":
      return {
        ...DEFAULT_DRAW_SETTINGS,
        brushSize: 40,
        opacity: 100,
        hardness: 35,
      };
    case "spot-heal":
      return {
        ...DEFAULT_DRAW_SETTINGS,
        brushSize: 28,
        opacity: 100,
      };
    case "remove":
      return {
        ...DEFAULT_DRAW_SETTINGS,
        brushSize: 48,
        opacity: 100,
      };
    case "generative-fill":
      return {
        ...DEFAULT_DRAW_SETTINGS,
        brushSize: 24,
        opacity: 100,
        prompt: "",
      };
  }
}
