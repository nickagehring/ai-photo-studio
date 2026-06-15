"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { displayPointToWorld } from "@/lib/studioCrop";
import {
  loadDrawImage,
  paintBrushStamp,
  paintBrushStroke,
  paintCloneStamp,
  paintCloneStroke,
  paintEraserStamp,
  paintEraserStroke,
  type WorldPoint,
} from "@/lib/studioDrawOps";
import { healBrushStamp, healBrushStroke } from "@/lib/studioHealOps";
import type { StudioLayerContent } from "@/lib/studioLayerContent";
import type {
  CompositeDrawToolId,
  LayerDrawToolId,
  StudioDrawToolId,
} from "@/lib/studioDrawTools";
import { cn } from "@/lib/utils";

export type LayerDrawStrokeTarget = {
  mode: "layer";
  layerId: string;
  content: StudioLayerContent;
};

export type CompositeDrawStrokeTarget = {
  mode: "composite";
  dataUrl: string;
  width: number;
  height: number;
};

export type DrawStrokeTarget = LayerDrawStrokeTarget | CompositeDrawStrokeTarget;

export function DrawOverlay({
  interactive,
  toolId,
  worldWidth,
  worldHeight,
  renderScale,
  brushSize,
  color,
  opacity,
  hardness,
  cloneSource,
  compositeDataUrl,
  onCloneSourceSet,
  onStrokeStart,
  onLayerStrokeCommit,
  onCompositeStrokeCommit,
  onDraggingChange,
}: {
  interactive: boolean;
  toolId: LayerDrawToolId | CompositeDrawToolId;
  worldWidth: number;
  worldHeight: number;
  renderScale: number;
  brushSize: number;
  color: string;
  opacity: number;
  hardness: number;
  cloneSource: WorldPoint | null;
  compositeDataUrl?: string | null;
  onCloneSourceSet?: (point: WorldPoint) => void;
  onStrokeStart: () => DrawStrokeTarget | null | Promise<DrawStrokeTarget | null>;
  onLayerStrokeCommit: (layerId: string, dataUrl: string) => void;
  onCompositeStrokeCommit: (dataUrl: string) => void;
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const strokeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetRef = useRef<DrawStrokeTarget | null>(null);
  const lastPointRef = useRef<WorldPoint | null>(null);
  const strokeStartRef = useRef<WorldPoint | null>(null);
  const [dragging, setDragging] = useState(false);

  const healPasses = toolId === "remove" ? 3 : 1;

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

  const paintPreview = useCallback(() => {
    const previewCanvas = previewCanvasRef.current;
    const strokeCanvas = strokeCanvasRef.current;
    if (!previewCanvas || !strokeCanvas) return;

    const displayWidth = Math.max(1, Math.round(worldWidth * renderScale));
    const displayHeight = Math.max(1, Math.round(worldHeight * renderScale));
    previewCanvas.width = displayWidth;
    previewCanvas.height = displayHeight;

    const ctx = previewCanvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, displayWidth, displayHeight);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(strokeCanvas, 0, 0, displayWidth, displayHeight);
  }, [renderScale, worldHeight, worldWidth]);

  const ensureStrokeCanvas = useCallback(() => {
    if (!strokeCanvasRef.current) {
      strokeCanvasRef.current = document.createElement("canvas");
    }
    const canvas = strokeCanvasRef.current;
    if (canvas.width !== worldWidth || canvas.height !== worldHeight) {
      canvas.width = worldWidth;
      canvas.height = worldHeight;
    }
    return canvas;
  }, [worldHeight, worldWidth]);

  const ensureSourceCanvas = useCallback(async () => {
    if (!sourceCanvasRef.current) {
      sourceCanvasRef.current = document.createElement("canvas");
    }
    const canvas = sourceCanvasRef.current;
    canvas.width = worldWidth;
    canvas.height = worldHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx || !compositeDataUrl) return null;

    try {
      const img = await loadDrawImage(compositeDataUrl);
      ctx.clearRect(0, 0, worldWidth, worldHeight);
      ctx.drawImage(img, 0, 0, worldWidth, worldHeight);
      return ctx;
    } catch {
      return null;
    }
  }, [compositeDataUrl, worldHeight, worldWidth]);

  const applyStamp = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      point: WorldPoint,
      sourceCtx: CanvasRenderingContext2D | null
    ) => {
      if (toolId === "brush") {
        paintBrushStamp(ctx, point.x, point.y, brushSize, color, opacity);
        return;
      }
      if (toolId === "eraser") {
        paintEraserStamp(ctx, point.x, point.y, brushSize, opacity);
        return;
      }
      if (toolId === "clone-stamp" && sourceCtx && cloneSource && strokeStartRef.current) {
        paintCloneStamp(
          ctx,
          sourceCtx,
          point.x,
          point.y,
          point.x - (strokeStartRef.current.x - cloneSource.x),
          point.y - (strokeStartRef.current.y - cloneSource.y),
          brushSize,
          opacity,
          hardness
        );
        return;
      }
      if (toolId === "spot-heal" || toolId === "remove") {
        const imageData = ctx.getImageData(0, 0, worldWidth, worldHeight);
        healBrushStamp(imageData, point.x, point.y, brushSize, healPasses);
        ctx.putImageData(imageData, 0, 0);
      }
    },
    [brushSize, cloneSource, color, hardness, healPasses, opacity, toolId, worldHeight, worldWidth]
  );

  const applyStroke = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      from: WorldPoint,
      to: WorldPoint,
      sourceCtx: CanvasRenderingContext2D | null
    ) => {
      if (toolId === "brush") {
        paintBrushStroke(ctx, from, to, brushSize, color, opacity);
        return;
      }
      if (toolId === "eraser") {
        paintEraserStroke(ctx, from, to, brushSize, opacity);
        return;
      }
      if (toolId === "clone-stamp" && sourceCtx && cloneSource && strokeStartRef.current) {
        paintCloneStroke(
          ctx,
          sourceCtx,
          from,
          to,
          cloneSource,
          strokeStartRef.current,
          brushSize,
          opacity,
          hardness
        );
        return;
      }
      if (toolId === "spot-heal" || toolId === "remove") {
        const imageData = ctx.getImageData(0, 0, worldWidth, worldHeight);
        healBrushStroke(imageData, from, to, brushSize, healPasses);
        ctx.putImageData(imageData, 0, 0);
      }
    },
    [brushSize, cloneSource, color, hardness, healPasses, opacity, toolId, worldHeight, worldWidth]
  );

  const beginStroke = useCallback(
    async (point: WorldPoint) => {
      const target = await onStrokeStart();
      if (!target) {
        onDraggingChange?.(false);
        setDragging(false);
        return;
      }

      targetRef.current = target;
      strokeStartRef.current = point;
      lastPointRef.current = point;

      const canvas = ensureStrokeCanvas();
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, worldWidth, worldHeight);

      if (target.mode === "layer") {
        try {
          const img = await loadDrawImage(target.content.dataUrl);
          ctx.drawImage(img, 0, 0, worldWidth, worldHeight);
        } catch {
          ctx.clearRect(0, 0, worldWidth, worldHeight);
        }
      } else {
        try {
          const img = await loadDrawImage(target.dataUrl);
          ctx.drawImage(img, 0, 0, worldWidth, worldHeight);
        } catch {
          ctx.clearRect(0, 0, worldWidth, worldHeight);
        }
      }

      let sourceCtx: CanvasRenderingContext2D | null = null;
      if (toolId === "clone-stamp") {
        sourceCtx = await ensureSourceCanvas();
      }

      applyStamp(ctx, point, sourceCtx);
      paintPreview();
    },
    [
      applyStamp,
      ensureSourceCanvas,
      ensureStrokeCanvas,
      onStrokeStart,
      paintPreview,
      toolId,
      worldHeight,
      worldWidth,
      onDraggingChange,
    ]
  );

  const continueStroke = useCallback(
    async (point: WorldPoint) => {
      const canvas = strokeCanvasRef.current;
      const lastPoint = lastPointRef.current;
      if (!canvas || !lastPoint) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let sourceCtx: CanvasRenderingContext2D | null = null;
      if (toolId === "clone-stamp") {
        sourceCtx = await ensureSourceCanvas();
      }

      applyStroke(ctx, lastPoint, point, sourceCtx);
      lastPointRef.current = point;
      paintPreview();
    },
    [applyStroke, ensureSourceCanvas, paintPreview, toolId]
  );

  const endStroke = useCallback(() => {
    const target = targetRef.current;
    const canvas = strokeCanvasRef.current;
    if (target && canvas) {
      const dataUrl = canvas.toDataURL("image/png");
      if (target.mode === "layer") {
        onLayerStrokeCommit(target.layerId, dataUrl);
      } else {
        onCompositeStrokeCommit(dataUrl);
      }
    }
    targetRef.current = null;
    lastPointRef.current = null;
    strokeStartRef.current = null;

    const previewCanvas = previewCanvasRef.current;
    if (previewCanvas) {
      const ctx = previewCanvas.getContext("2d");
      ctx?.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    }
  }, [onCompositeStrokeCommit, onLayerStrokeCommit]);

  const setStrokeDragging = useCallback(
    (next: boolean) => {
      setDragging(next);
      onDraggingChange?.(next);
    },
    [onDraggingChange]
  );

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive) return;
      event.preventDefault();
      event.stopPropagation();

      const point = worldPointFromEvent(event.clientX, event.clientY);

      if (toolId === "clone-stamp" && event.altKey) {
        onCloneSourceSet?.(point);
        return;
      }

      if (toolId === "clone-stamp" && !cloneSource) {
        return;
      }

      event.currentTarget.setPointerCapture(event.pointerId);
      setStrokeDragging(true);
      void beginStroke(point);
    },
    [
      beginStroke,
      cloneSource,
      interactive,
      onCloneSourceSet,
      setStrokeDragging,
      toolId,
      worldPointFromEvent,
    ]
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!interactive || !dragging) return;
      event.preventDefault();
      event.stopPropagation();
      void continueStroke(worldPointFromEvent(event.clientX, event.clientY));
    },
    [continueStroke, dragging, interactive, worldPointFromEvent]
  );

  const finishPointer = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      endStroke();
      setStrokeDragging(false);
    },
    [dragging, endStroke, setStrokeDragging]
  );

  useEffect(() => {
    if (!dragging) return;
    const onWindowBlur = () => {
      endStroke();
      setStrokeDragging(false);
    };
    window.addEventListener("blur", onWindowBlur);
    return () => window.removeEventListener("blur", onWindowBlur);
  }, [dragging, endStroke, setStrokeDragging]);

  const cursorClass =
    toolId === "clone-stamp" && !cloneSource
      ? "cursor-not-allowed"
      : "cursor-crosshair";

  return (
    <div
      ref={surfaceRef}
      className={cn(
        "absolute inset-0 z-20 touch-none select-none",
        interactive ? cursorClass : "pointer-events-none"
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
    >
      <canvas
        ref={previewCanvasRef}
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden
      />
    </div>
  );
}

export type { StudioDrawToolId };
