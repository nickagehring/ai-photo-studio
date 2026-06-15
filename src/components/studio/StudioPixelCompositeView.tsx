"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import type { StudioLayer } from "@/lib/studioLayerModel";
import {
  paintStudioLayersOnCanvas,
  type StudioLayerContentById,
} from "@/lib/studioLayerContent";
import { studioPixelGridStyle } from "@/lib/studioPixelGrid";

function buildLayerPaintKey(
  layers: StudioLayer[],
  contentsByLayerId: StudioLayerContentById,
  hiddenLayerId: string | null
): string {
  return [
    hiddenLayerId ?? "",
    ...layers.map((layer) => {
      const content = contentsByLayerId[layer.id];
      if (!content) return `${layer.id}:missing`;
      return [
        layer.id,
        layer.visible ? 1 : 0,
        layer.opacity,
        content.dataUrl,
        content.offsetX,
        content.offsetY,
        content.width,
        content.height,
        content.rotationDeg ?? 0,
      ].join(",");
    }),
  ].join("|");
}

export const StudioPixelCompositeView = memo(function StudioPixelCompositeView({
  layers,
  contentsByLayerId,
  worldWidth,
  worldHeight,
  displayWidth,
  displayHeight,
  cellSize,
  hiddenLayerId = null,
}: {
  layers: StudioLayer[];
  contentsByLayerId: StudioLayerContentById;
  worldWidth: number;
  worldHeight: number;
  displayWidth: number;
  displayHeight: number;
  cellSize: number;
  hiddenLayerId?: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const generationRef = useRef(0);
  const paintKey = useMemo(
    () => buildLayerPaintKey(layers, contentsByLayerId, hiddenLayerId),
    [contentsByLayerId, hiddenLayerId, layers]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || worldWidth <= 0 || worldHeight <= 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    canvas.width = worldWidth;
    canvas.height = worldHeight;

    void paintStudioLayersOnCanvas(
      ctx,
      worldWidth,
      worldHeight,
      layers,
      contentsByLayerId,
      hiddenLayerId
    ).then(() => {
      if (generation !== generationRef.current) return;
    });
  }, [contentsByLayerId, hiddenLayerId, layers, paintKey, worldHeight, worldWidth]);

  return (
    <div
      className="relative overflow-hidden"
      style={{ width: displayWidth, height: displayHeight }}
    >
      <canvas
        ref={canvasRef}
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: worldWidth,
          height: worldHeight,
          transform: `scale(${cellSize})`,
          imageRendering: "pixelated",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={studioPixelGridStyle(cellSize)}
      />
    </div>
  );
});
