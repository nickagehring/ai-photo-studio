import type { CSSProperties } from "react";

export function studioPixelGridStyle(cellSize: number): CSSProperties {
  return {
    backgroundImage: [
      "linear-gradient(to right, rgba(255,255,255,0.25) 1px, transparent 1px)",
      "linear-gradient(to bottom, rgba(255,255,255,0.25) 1px, transparent 1px)",
    ].join(", "),
    backgroundSize: `${cellSize}px ${cellSize}px`,
  };
}
