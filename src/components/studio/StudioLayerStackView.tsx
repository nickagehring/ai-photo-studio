"use client";

import { memo } from "react";
import { StudioLayerStackLayer } from "@/components/studio/StudioLayerStackLayer";
import type { StudioLayer } from "@/lib/studioLayerModel";
import type { StudioLayerContentById } from "@/lib/studioLayerContent";
import { studioPixelGridStyle } from "@/lib/studioPixelGrid";
import { cn } from "@/lib/utils";

export const StudioLayerStackView = memo(function StudioLayerStackView({
  layers,
  contentsByLayerId,
  worldWidth,
  worldHeight,
  displayWidth,
  displayHeight,
  pixelMode,
  cellSize,
  hiddenLayerId = null,
  className,
}: {
  layers: StudioLayer[];
  contentsByLayerId: StudioLayerContentById;
  worldWidth: number;
  worldHeight: number;
  displayWidth: number;
  displayHeight: number;
  pixelMode: boolean;
  cellSize: number;
  hiddenLayerId?: string | null;
  className?: string;
}) {
  const stack = (
    <div
      className="relative bg-[#2a2d2d]"
      style={{
        width: worldWidth,
        height: worldHeight,
        backgroundImage: pixelMode
          ? undefined
          : [
              "linear-gradient(45deg, #333 25%, transparent 25%)",
              "linear-gradient(-45deg, #333 25%, transparent 25%)",
              "linear-gradient(45deg, transparent 75%, #333 75%)",
              "linear-gradient(-45deg, transparent 75%, #333 75%)",
            ].join(", "),
        backgroundSize: pixelMode ? undefined : "16px 16px",
        backgroundPosition: pixelMode ? undefined : "0 0, 0 8px, 8px -8px, -8px 0",
      }}
    >
      {layers.map((layer) => {
        if (
          !layer.visible ||
          layer.kind === "adjustment" ||
          layer.id === hiddenLayerId
        ) {
          return null;
        }
        const content = contentsByLayerId[layer.id];
        if (!content) return null;

        return (
          <StudioLayerStackLayer
            key={layer.id}
            content={content}
            opacity={layer.opacity}
            pixelMode={pixelMode}
          />
        );
      })}
    </div>
  );

  if (pixelMode) {
    return (
      <div
        className={cn("relative overflow-hidden", className)}
        style={{ width: displayWidth, height: displayHeight }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            transform: `scale(${cellSize})`,
          }}
        >
          {stack}
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={studioPixelGridStyle(cellSize)}
        />
      </div>
    );
  }

  return (
    <div
      className={cn("relative overflow-hidden shadow-sm", className)}
      style={{ width: displayWidth, height: displayHeight }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: worldWidth,
          height: worldHeight,
          transform: `scale(${displayWidth / Math.max(worldWidth, 1)})`,
        }}
      >
        {stack}
      </div>
    </div>
  );
});
