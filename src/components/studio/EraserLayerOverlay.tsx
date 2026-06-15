"use client";

import { useCallback } from "react";
import { displayPointToWorld } from "@/lib/studioCrop";
import { cn } from "@/lib/utils";

export function EraserLayerOverlay({
  interactive,
  renderScale,
  worldWidth,
  worldHeight,
  onEraseLayerAtPoint,
}: {
  interactive: boolean;
  renderScale: number;
  worldWidth: number;
  worldHeight: number;
  onEraseLayerAtPoint: (worldX: number, worldY: number) => void;
}) {
  const worldPointFromEvent = useCallback(
    (clientX: number, clientY: number, surface: HTMLDivElement) => {
      const rect = surface.getBoundingClientRect();
      const point = displayPointToWorld(
        clientX - rect.left,
        clientY - rect.top,
        renderScale
      );
      return {
        x: Math.max(0, Math.min(worldWidth, point.x)),
        y: Math.max(0, Math.min(worldHeight, point.y)),
      };
    },
    [renderScale, worldHeight, worldWidth]
  );

  return (
    <div
      className={cn(
        "absolute inset-0 z-20 touch-none select-none",
        interactive ? "cursor-pointer" : "pointer-events-none"
      )}
      onPointerDown={(event) => {
        if (!interactive) return;
        event.preventDefault();
        event.stopPropagation();
        const point = worldPointFromEvent(
          event.clientX,
          event.clientY,
          event.currentTarget
        );
        onEraseLayerAtPoint(point.x, point.y);
      }}
    />
  );
}
