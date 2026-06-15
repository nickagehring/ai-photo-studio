"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { displayPointToWorld } from "@/lib/studioCrop";
import {
  combineModeFromPointerEvent,
  combineMasks,
  type SelectionCombineMode,
  type SelectionMask,
} from "@/lib/studioSelectionModel";
import {
  createEllipseMaskFromDrag,
  createLassoMask,
  createMagicWandMask,
  createRectMaskFromDrag,
  paintQuickSelectionMask,
  type WorldPoint,
} from "@/lib/studioSelectionOps";
import type { StudioSelectionToolId } from "@/lib/studioSelectionTools";
import { cn } from "@/lib/utils";

type DragSession =
  | {
      kind: "rect" | "ellipse";
      start: WorldPoint;
      combineMode: SelectionCombineMode;
      constrain: boolean;
    }
  | {
      kind: "lasso" | "quick-selection";
      points: WorldPoint[];
      combineMode: SelectionCombineMode;
      lastPoint: WorldPoint;
    };

function distanceBetween(a: WorldPoint, b: WorldPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function SelectionOverlay({
  interactive,
  toolId,
  mask,
  imageData,
  worldWidth,
  worldHeight,
  renderScale,
  tolerance,
  brushSize,
  onMaskChange,
  onDraggingChange,
}: {
  interactive: boolean;
  toolId: StudioSelectionToolId;
  mask: SelectionMask | null;
  imageData: ImageData | null;
  worldWidth: number;
  worldHeight: number;
  renderScale: number;
  tolerance: number;
  brushSize: number;
  onMaskChange: (mask: SelectionMask) => void;
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [draftPoints, setDraftPoints] = useState<WorldPoint[]>([]);
  const [draftEnd, setDraftEnd] = useState<WorldPoint | null>(null);
  const [dragging, setDragging] = useState(false);

  const worldPointFromEvent = useCallback(
    (clientX: number, clientY: number): WorldPoint => {
      const surface = surfaceRef.current;
      if (!surface) return { x: 0, y: 0 };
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

  const paintOverlay = useCallback(
    (previewMask: SelectionMask | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const displayWidth = worldWidth * renderScale;
      const displayHeight = worldHeight * renderScale;
      canvas.width = Math.max(1, Math.round(displayWidth));
      canvas.height = Math.max(1, Math.round(displayHeight));
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const activeMask = previewMask ?? mask;
      if (!activeMask) return;

      const overlay = ctx.createImageData(canvas.width, canvas.height);
      const data = overlay.data;
      for (let y = 0; y < canvas.height; y += 1) {
        const sy = Math.min(
          worldHeight - 1,
          Math.floor(y / renderScale)
        );
        for (let x = 0; x < canvas.width; x += 1) {
          const sx = Math.min(
            worldWidth - 1,
            Math.floor(x / renderScale)
          );
          if (activeMask[sy * worldWidth + sx]! > 0) {
            const offset = (y * canvas.width + x) * 4;
            data[offset] = 56;
            data[offset + 1] = 132;
            data[offset + 2] = 255;
            data[offset + 3] = 90;
          }
        }
      }
      ctx.putImageData(overlay, 0, 0);

      if (draftEnd && dragRef.current?.kind === "rect") {
        const start = dragRef.current.start;
        const left = Math.min(start.x, draftEnd.x) * renderScale;
        const top = Math.min(start.y, draftEnd.y) * renderScale;
        const width = Math.abs(draftEnd.x - start.x) * renderScale;
        const height = Math.abs(draftEnd.y - start.y) * renderScale;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(left, top, width, height);
        ctx.setLineDash([]);
      }

      if (draftEnd && dragRef.current?.kind === "ellipse") {
        const start = dragRef.current.start;
        const left = Math.min(start.x, draftEnd.x) * renderScale;
        const top = Math.min(start.y, draftEnd.y) * renderScale;
        const width = Math.abs(draftEnd.x - start.x) * renderScale;
        const height = Math.abs(draftEnd.y - start.y) * renderScale;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.ellipse(
          left + width / 2,
          top + height / 2,
          Math.max(1, width / 2),
          Math.max(1, height / 2),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (draftPoints.length > 1) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(draftPoints[0]!.x * renderScale, draftPoints[0]!.y * renderScale);
        for (let i = 1; i < draftPoints.length; i += 1) {
          ctx.lineTo(
            draftPoints[i]!.x * renderScale,
            draftPoints[i]!.y * renderScale
          );
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    },
    [draftEnd, draftPoints, mask, renderScale, worldHeight, worldWidth]
  );

  useEffect(() => {
    paintOverlay(null);
  }, [mask, paintOverlay]);

  const commitMask = useCallback(
    (next: SelectionMask, mode: SelectionCombineMode) => {
      onMaskChange(combineMasks(mask, next, mode));
    },
    [mask, onMaskChange]
  );

  const finishDrag = useCallback(() => {
    dragRef.current = null;
    setDraftEnd(null);
    setDraftPoints([]);
    setDragging(false);
    onDraggingChange?.(false);
    paintOverlay(null);
  }, [onDraggingChange, paintOverlay]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!interactive || !imageData) return;
      event.preventDefault();
      event.stopPropagation();
      const point = worldPointFromEvent(event.clientX, event.clientY);
      const combineMode = combineModeFromPointerEvent(event);

      if (toolId === "magic-wand") {
        const next = createMagicWandMask(
          imageData,
          point.x,
          point.y,
          tolerance
        );
        commitMask(next, combineMode);
        return;
      }

      if (toolId === "rect-select" || toolId === "ellipse-select") {
        dragRef.current = {
          kind: toolId === "rect-select" ? "rect" : "ellipse",
          start: point,
          combineMode,
          constrain: event.shiftKey,
        };
        setDraftEnd(point);
        setDragging(true);
        onDraggingChange?.(true);
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        return;
      }

      if (toolId === "lasso" || toolId === "quick-selection") {
        dragRef.current = {
          kind: toolId,
          points: [point],
          combineMode,
          lastPoint: point,
        };
        setDraftPoints([point]);
        setDragging(true);
        onDraggingChange?.(true);
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      }
    },
    [
      commitMask,
      imageData,
      interactive,
      onDraggingChange,
      tolerance,
      toolId,
      worldPointFromEvent,
    ]
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!interactive) return;
      const drag = dragRef.current;
      if (!drag || !imageData) return;
      event.preventDefault();
      const point = worldPointFromEvent(event.clientX, event.clientY);

      if (drag.kind === "rect" || drag.kind === "ellipse") {
        setDraftEnd(point);
        const preview =
          drag.kind === "rect"
            ? createRectMaskFromDrag(
                worldWidth,
                worldHeight,
                drag.start,
                point,
                event.shiftKey
              )
            : createEllipseMaskFromDrag(
                worldWidth,
                worldHeight,
                drag.start,
                point,
                event.shiftKey
              );
        paintOverlay(preview);
        return;
      }

      if (drag.kind !== "lasso" && drag.kind !== "quick-selection") return;
      if (distanceBetween(point, drag.lastPoint) < 2) return;

      if (drag.kind === "lasso") {
        const points = [...drag.points, point];
        dragRef.current = { ...drag, points, lastPoint: point };
        setDraftPoints(points);
        paintOverlay(createLassoMask(worldWidth, worldHeight, points));
        return;
      }

      const painted = paintQuickSelectionMask(
        imageData,
        mask ?? new Uint8Array(worldWidth * worldHeight),
        point.x,
        point.y,
        brushSize,
        tolerance
      );
      dragRef.current = { ...drag, lastPoint: point };
      paintOverlay(painted);
    },
    [
      brushSize,
      imageData,
      interactive,
      mask,
      paintOverlay,
      tolerance,
      worldHeight,
      worldPointFromEvent,
      worldWidth,
    ]
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent) => {
      if (!interactive) return;
      const drag = dragRef.current;
      if (!drag || !imageData) {
        finishDrag();
        return;
      }

      const point = worldPointFromEvent(event.clientX, event.clientY);

      if (drag.kind === "rect" || drag.kind === "ellipse") {
        const next =
          drag.kind === "rect"
            ? createRectMaskFromDrag(
                worldWidth,
                worldHeight,
                drag.start,
                point,
                event.shiftKey
              )
            : createEllipseMaskFromDrag(
                worldWidth,
                worldHeight,
                drag.start,
                point,
                event.shiftKey
              );
        commitMask(next, drag.combineMode);
      } else if (drag.kind === "lasso" || drag.kind === "quick-selection") {
        const points =
          distanceBetween(point, drag.lastPoint) >= 2
            ? [...drag.points, point]
            : drag.points;
        if (drag.kind === "lasso") {
          if (points.length >= 3) {
            commitMask(
              createLassoMask(worldWidth, worldHeight, points),
              drag.combineMode
            );
          }
        } else {
          const painted = paintQuickSelectionMask(
            imageData,
            mask ?? new Uint8Array(worldWidth * worldHeight),
            point.x,
            point.y,
            brushSize,
            tolerance
          );
          commitMask(painted, drag.combineMode);
        }
      }

      finishDrag();
    },
    [
      brushSize,
      commitMask,
      finishDrag,
      imageData,
      interactive,
      mask,
      tolerance,
      worldHeight,
      worldPointFromEvent,
      worldWidth,
    ]
  );

  const cursorClass = interactive
    ? toolId === "magic-wand"
      ? "cursor-crosshair"
      : toolId === "quick-selection"
        ? "cursor-cell"
        : "cursor-crosshair"
    : "pointer-events-none";

  return (
    <div
      ref={surfaceRef}
      className={cn(
        "absolute inset-0 z-20 touch-none select-none",
        cursorClass,
        interactive && dragging && "cursor-grabbing"
      )}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerMove={interactive ? onPointerMove : undefined}
      onPointerUp={interactive ? onPointerUp : undefined}
      onPointerCancel={interactive ? finishDrag : undefined}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
