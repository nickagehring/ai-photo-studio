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
      {
        id: "adjustments",
        label: "Adjustments",
        description: "Hue, saturation, vibrance, and sharpen",
      },
      {
        id: "move-layer",
        label: "Transform",
        description: "Move, resize, and rotate pasted layers",
      },
    ],
  },
  {
    id: "selection",
    label: "Select",
    tools: [
      {
        id: "rect-select",
        label: "Rectangular Marquee",
        description: "Drag a rectangular selection",
      },
      {
        id: "ellipse-select",
        label: "Elliptical Marquee",
        description: "Drag an elliptical selection",
      },
      { id: "lasso", label: "Lasso", description: "Draw a freehand selection" },
      {
        id: "magic-wand",
        label: "Magic Wand",
        description: "Select similarly colored areas",
      },
      {
        id: "quick-selection",
        label: "Quick Selection",
        description: "Paint to expand a selection",
      },
      {
        id: "select-subject",
        label: "Subject Select",
        description: "Select the main subject",
      },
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
