export const DRAW_TOOL_IDS = [
  "brush",
  "eraser",
  "clone-stamp",
  "spot-heal",
  "remove",
  "generative-fill",
] as const;

export type StudioDrawToolId = (typeof DRAW_TOOL_IDS)[number];

const DRAW_TOOL_ID_SET = new Set<string>(DRAW_TOOL_IDS);

export const LAYER_DRAW_TOOL_IDS = [
  "brush",
  "eraser",
  "clone-stamp",
] as const;

export type LayerDrawToolId = (typeof LAYER_DRAW_TOOL_IDS)[number];

export const COMPOSITE_DRAW_TOOL_IDS = ["spot-heal", "remove"] as const;

export type CompositeDrawToolId = (typeof COMPOSITE_DRAW_TOOL_IDS)[number];

export function isDrawToolId(
  toolId: string | null
): toolId is StudioDrawToolId {
  return toolId != null && DRAW_TOOL_ID_SET.has(toolId);
}

export function isLayerDrawToolId(
  toolId: string | null
): toolId is LayerDrawToolId {
  return (
    toolId === "brush" ||
    toolId === "eraser" ||
    toolId === "clone-stamp"
  );
}

export function isCompositeDrawToolId(
  toolId: string | null
): toolId is CompositeDrawToolId {
  return toolId === "spot-heal" || toolId === "remove";
}

export function isPaintDrawToolId(
  toolId: string | null
): toolId is LayerDrawToolId | CompositeDrawToolId {
  return isLayerDrawToolId(toolId) || isCompositeDrawToolId(toolId);
}

export function drawToolLabel(toolId: StudioDrawToolId): string {
  switch (toolId) {
    case "brush":
      return "Brush";
    case "eraser":
      return "Eraser";
    case "clone-stamp":
      return "Clone Stamp";
    case "spot-heal":
      return "Spot Healing";
    case "remove":
      return "Remove";
    case "generative-fill":
      return "Generative Fill";
  }
}

export function isImplementedDrawToolId(
  toolId: StudioDrawToolId | null
): toolId is StudioDrawToolId {
  return toolId != null && DRAW_TOOL_ID_SET.has(toolId);
}
