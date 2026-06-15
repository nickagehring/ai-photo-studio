export const SELECTION_TOOL_IDS = [
  "rect-select",
  "ellipse-select",
  "lasso",
  "magic-wand",
  "quick-selection",
  "select-subject",
] as const;

export type StudioSelectionToolId = (typeof SELECTION_TOOL_IDS)[number];

const SELECTION_TOOL_ID_SET = new Set<string>(SELECTION_TOOL_IDS);

export function isSelectionToolId(
  toolId: string | null
): toolId is StudioSelectionToolId {
  return toolId != null && SELECTION_TOOL_ID_SET.has(toolId);
}

export function selectionToolLabel(toolId: StudioSelectionToolId): string {
  switch (toolId) {
    case "rect-select":
      return "Rectangular Marquee";
    case "ellipse-select":
      return "Elliptical Marquee";
    case "lasso":
      return "Lasso";
    case "magic-wand":
      return "Magic Wand";
    case "quick-selection":
      return "Quick Selection";
    case "select-subject":
      return "Subject Select";
  }
}
