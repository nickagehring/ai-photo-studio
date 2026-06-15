"use client";

import { useCallback, useRef, useState } from "react";
import {
  applyCropResize,
  clampStudioCropRect,
  displayPointToWorld,
  moveStudioCropRect,
  type CropHandle,
  type StudioCropRect,
} from "@/lib/studioCrop";
import { cn } from "@/lib/utils";

const HANDLES: CropHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const HANDLE_CLASS: Record<CropHandle, string> = {
  nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
  n: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
  ne: "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
  e: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
  se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
  s: "left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
  sw: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  w: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
};

type DragSession =
  | {
      kind: "move";
      startRect: StudioCropRect;
      startWorldX: number;
      startWorldY: number;
    }
  | {
      kind: "resize";
      handle: CropHandle;
      startRect: StudioCropRect;
      startWorldX: number;
      startWorldY: number;
    };

type DragSessionStart =
  | { kind: "move"; startRect: StudioCropRect }
  | { kind: "resize"; handle: CropHandle; startRect: StudioCropRect };

export function CropOverlay({
  cropRect,
  worldWidth,
  worldHeight,
  renderScale,
  onChange,
}: {
  cropRect: StudioCropRect;
  worldWidth: number;
  worldHeight: number;
  renderScale: number;
  onChange: (rect: StudioCropRect) => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [dragging, setDragging] = useState(false);

  const displayLeft = cropRect.x * renderScale;
  const displayTop = cropRect.y * renderScale;
  const displayWidth = cropRect.width * renderScale;
  const displayHeight = cropRect.height * renderScale;

  const worldPointFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const surface = surfaceRef.current;
      if (!surface) return { x: 0, y: 0 };
      const rect = surface.getBoundingClientRect();
      return displayPointToWorld(
        clientX - rect.left,
        clientY - rect.top,
        renderScale
      );
    },
    [renderScale]
  );

  const finishDrag = useCallback(() => {
    dragRef.current = null;
    setDragging(false);
  }, []);

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      event.preventDefault();
      const pt = worldPointFromEvent(event.clientX, event.clientY);

      if (drag.kind === "move") {
        onChange(
          moveStudioCropRect(
            drag.startRect,
            pt.x - drag.startWorldX,
            pt.y - drag.startWorldY,
            worldWidth,
            worldHeight
          )
        );
        return;
      }

      onChange(
        applyCropResize(
          drag.startRect,
          drag.handle,
          pt.x - drag.startWorldX,
          pt.y - drag.startWorldY,
          worldWidth,
          worldHeight
        )
      );
    },
    [onChange, worldHeight, worldPointFromEvent, worldWidth]
  );

  const startDrag = useCallback(
    (
      event: React.PointerEvent,
      session: DragSessionStart
    ) => {
      event.preventDefault();
      event.stopPropagation();
      const pt = worldPointFromEvent(event.clientX, event.clientY);
      dragRef.current = {
        ...session,
        startWorldX: pt.x,
        startWorldY: pt.y,
      };
      setDragging(true);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    },
    [worldPointFromEvent]
  );

  return (
    <div
      ref={surfaceRef}
      className={cn(
        "absolute inset-0 z-20 touch-none select-none",
        dragging && "cursor-grabbing"
      )}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      <div
        className="absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
        style={{
          left: displayLeft,
          top: displayTop,
          width: displayWidth,
          height: displayHeight,
          boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)",
          cursor: "move",
        }}
        onPointerDown={(event) =>
          startDrag(event, { kind: "move", startRect: cropRect })
        }
      >
        {HANDLES.map((handle) => (
          <div
            key={handle}
            className={cn(
              "absolute h-2.5 w-2.5 rounded-sm border border-black/70 bg-white",
              HANDLE_CLASS[handle]
            )}
            onPointerDown={(event) =>
              startDrag(event, {
                kind: "resize",
                handle,
                startRect: cropRect,
              })
            }
          />
        ))}
      </div>
    </div>
  );
}

export function normalizeCropRectForApply(
  rect: StudioCropRect,
  worldWidth: number,
  worldHeight: number
): StudioCropRect {
  return clampStudioCropRect(rect, worldWidth, worldHeight);
}
