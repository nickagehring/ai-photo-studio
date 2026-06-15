export type SelectionMask = Uint8Array;

export type SelectionCombineMode = "new" | "add" | "subtract" | "intersect";

export type SelectionBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type StudioSelectionSettings = {
  tolerance: number;
  brushSize: number;
};

export const DEFAULT_SELECTION_SETTINGS: StudioSelectionSettings = {
  tolerance: 32,
  brushSize: 30,
};

export function createEmptyMask(width: number, height: number): SelectionMask {
  return new Uint8Array(width * height);
}

export function hasSelection(mask: SelectionMask | null | undefined): boolean {
  if (!mask) return false;
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]! > 0) return true;
  }
  return false;
}

export function maskPixelCount(mask: SelectionMask | null | undefined): number {
  if (!mask) return 0;
  let count = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]! > 0) count += 1;
  }
  return count;
}

export function selectionBounds(
  mask: SelectionMask,
  width: number,
  height: number
): SelectionBounds | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x]! > 0) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  if (maxX < 0) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function combineMasks(
  existing: SelectionMask | null,
  next: SelectionMask,
  mode: SelectionCombineMode
): SelectionMask {
  if (mode === "new" || !existing || existing.length !== next.length) {
    return next.slice();
  }

  const out = existing.slice();
  for (let i = 0; i < out.length; i += 1) {
    const selected = existing[i]! > 0;
    const candidate = next[i]! > 0;
    if (mode === "add") {
      out[i] = selected || candidate ? 255 : 0;
    } else if (mode === "subtract") {
      out[i] = selected && !candidate ? 255 : 0;
    } else {
      out[i] = selected && candidate ? 255 : 0;
    }
  }
  return out;
}

export function combineModeFromPointerEvent(event: {
  shiftKey: boolean;
  altKey: boolean;
}): SelectionCombineMode {
  if (event.shiftKey && event.altKey) return "intersect";
  if (event.shiftKey) return "add";
  if (event.altKey) return "subtract";
  return "new";
}
