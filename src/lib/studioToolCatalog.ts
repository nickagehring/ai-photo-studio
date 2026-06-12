export type StudioToolGroupId = "image" | "selection" | "draw";

export interface StudioToolItem {
  id: string;
  label: string;
  description?: string;
}

export interface StudioToolGroup {
  id: StudioToolGroupId;
  label: string;
  tools: StudioToolItem[];
}

export const STUDIO_TOOL_GROUPS: StudioToolGroup[] = [
  {
    id: "image",
    label: "Image",
    tools: [
      { id: "crop", label: "Crop", description: "Trim and recompose the canvas" },
      { id: "straighten", label: "Straighten", description: "Fix horizon and rotation" },
      { id: "levels", label: "Levels", description: "Black point, white point, midtones" },
      { id: "curves", label: "Curves", description: "Precise tonal control" },
      { id: "hue-saturation", label: "Hue / Saturation", description: "Shift color and intensity" },
      { id: "vibrance", label: "Vibrance", description: "Boost muted colors carefully" },
      { id: "sharpen", label: "Sharpen", description: "Add final crispness" },
    ],
  },
  {
    id: "selection",
    label: "Select",
    tools: [
      { id: "select-subject", label: "Select Subject", description: "Isolate the main subject" },
      { id: "quick-selection", label: "Quick Selection", description: "Paint a selection by edge" },
      { id: "magic-wand", label: "Magic Wand", description: "Select similar colors" },
      { id: "lasso", label: "Lasso", description: "Freehand selection" },
      { id: "rect-select", label: "Rectangle Select", description: "Box selection" },
      { id: "ellipse-select", label: "Ellipse Select", description: "Oval selection" },
    ],
  },
  {
    id: "draw",
    label: "Draw",
    tools: [
      { id: "brush", label: "Brush", description: "Paint and mask" },
      { id: "eraser", label: "Eraser", description: "Remove painted pixels" },
      { id: "clone-stamp", label: "Clone Stamp", description: "Copy pixels from another area" },
      { id: "spot-heal", label: "Spot Healing", description: "Remove small blemishes" },
      { id: "remove", label: "Remove", description: "AI object removal" },
      { id: "generative-fill", label: "Generative Fill", description: "AI fill inside a selection" },
    ],
  },
];
