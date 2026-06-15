"use client";

import { useCallback, useEffect, useRef } from "react";
import { displayPointToWorld } from "@/lib/studioCrop";
import type { StudioLayerContent } from "@/lib/studioLayerContent";
import { drawLayerPreviewOnCanvas } from "@/lib/studioLayerContent";
import {
  layerCenter,
  layerRotationDeg,
  moveLayerTransform,
  pointerAngleDeg,
  resizeLayerTransform,
  rotateLayerTransform,
  type LayerResizeHandle,
  type LayerTransformState,
} from "@/lib/studioLayerTransform";
import { cn } from "@/lib/utils";

type DragSession =
  | {
      kind: "move";
      start: LayerTransformState;
      startWorldX: number;
      startWorldY: number;
    }
  | {
      kind: "resize";
      handle: LayerResizeHandle;
      start: LayerTransformState;
      startWorldX: number;
      startWorldY: number;
    }
  | {
      kind: "rotate";
      start: LayerTransformState;
      centerX: number;
      centerY: number;
      startAngleDeg: number;
    };

const HANDLES: LayerResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const HANDLE_CLASS: Record<LayerResizeHandle, string> = {
  nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
  n: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
  ne: "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
  e: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
  se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
  s: "left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
  sw: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  w: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
};

function toTransformState(content: StudioLayerContent): LayerTransformState {
  return {
    offsetX: content.offsetX,
    offsetY: content.offsetY,
    width: content.width,
    height: content.height,
    rotationDeg: layerRotationDeg(content),
  };
}

function applyTransformToBox(
  box: HTMLElement,
  transform: LayerTransformState,
  renderScale: number,
  pixelMode: boolean
) {
  const displayW = pixelMode
    ? Math.round(transform.width * renderScale)
    : transform.width * renderScale;
  const displayH = pixelMode
    ? Math.round(transform.height * renderScale)
    : transform.height * renderScale;
  const cx = (transform.offsetX + transform.width / 2) * renderScale;
  const cy = (transform.offsetY + transform.height / 2) * renderScale;
  box.style.left = `${cx}px`;
  box.style.top = `${cy}px`;
  box.style.width = `${displayW}px`;
  box.style.height = `${displayH}px`;
  box.style.transform = `translate(-50%, -50%) rotate(${transform.rotationDeg}deg)`;
}

export function LayerTransformOverlay({
  content,
  layerDataUrl,
  renderScale,
  pixelMode = false,
  onTransformStart,
  onCommit,
  onCancel,
  onDraggingChange,
}: {
  content: StudioLayerContent;
  layerDataUrl: string;
  renderScale: number;
  pixelMode?: boolean;
  onTransformStart?: () => void;
  onCommit: (transform: LayerTransformState) => void;
  onCancel?: () => void;
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const surfaceRectRef = useRef<DOMRect | null>(null);
  const previewRef = useRef<LayerTransformState>(toTransformState(content));
  const draggingRef = useRef(false);
  const onDraggingChangeRef = useRef(onDraggingChange);
  onDraggingChangeRef.current = onDraggingChange;
  const removeWindowListenersRef = useRef<(() => void) | null>(null);

  const setDragging = useCallback((dragging: boolean) => {
    if (draggingRef.current === dragging) return;
    draggingRef.current = dragging;
    onDraggingChangeRef.current?.(dragging);
  }, []);

  const worldPointFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const rect = surfaceRectRef.current;
      if (!rect) return { x: 0, y: 0 };
      return displayPointToWorld(
        clientX - rect.left,
        clientY - rect.top,
        renderScale
      );
    },
    [renderScale]
  );

  const drawPreview = useCallback(
    (transform: LayerTransformState) => {
      const canvas = canvasRef.current;
      const img = sourceImageRef.current;
      if (!canvas || !img) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = Math.max(1, Math.round(transform.width));
      canvas.height = Math.max(1, Math.round(transform.height));
      drawLayerPreviewOnCanvas(
        ctx,
        img,
        transform.width,
        transform.height,
        pixelMode
      );
    },
    [pixelMode]
  );

  const applyPreview = useCallback(
    (transform: LayerTransformState) => {
      previewRef.current = transform;
      const box = boxRef.current;
      if (box) applyTransformToBox(box, transform, renderScale, pixelMode);
      drawPreview(transform);
    },
    [drawPreview, pixelMode, renderScale]
  );

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      sourceImageRef.current = img;
      if (!draggingRef.current) {
        drawPreview(previewRef.current);
      }
    };
    img.src = layerDataUrl;
  }, [drawPreview, layerDataUrl]);

  useEffect(() => {
    if (draggingRef.current) return;
    applyPreview(toTransformState(content));
  }, [applyPreview, content]);

  const finishDrag = useCallback(
    (commit: boolean) => {
      removeWindowListenersRef.current?.();
      removeWindowListenersRef.current = null;

      const drag = dragRef.current;
      const startTransform =
        drag?.kind === "move" || drag?.kind === "resize" || drag?.kind === "rotate"
          ? drag.start
          : null;
      dragRef.current = null;
      surfaceRectRef.current = null;
      setDragging(false);

      if (!drag) return;
      if (commit) {
        onCommit(previewRef.current);
      } else if (startTransform) {
        applyPreview(startTransform);
        onCancel?.();
      }
    },
    [applyPreview, onCancel, onCommit, setDragging]
  );

  const beginDrag = useCallback(
    (event: React.PointerEvent, createSession: (pt: { x: number; y: number }) => DragSession) => {
      event.preventDefault();
      event.stopPropagation();
      const surface = surfaceRef.current;
      if (!surface) return;

      surfaceRectRef.current = surface.getBoundingClientRect();
      onTransformStart?.();
      const pt = displayPointToWorld(
        event.clientX - surfaceRectRef.current.left,
        event.clientY - surfaceRectRef.current.top,
        renderScale
      );
      dragRef.current = createSession(pt);
      setDragging(true);

      const onPointerMove = (moveEvent: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag) return;
        moveEvent.preventDefault();
        const pt = worldPointFromClient(moveEvent.clientX, moveEvent.clientY);

        if (drag.kind === "move") {
          applyPreview(
            moveLayerTransform(
              drag.start,
              pt.x - drag.startWorldX,
              pt.y - drag.startWorldY
            )
          );
          return;
        }

        if (drag.kind === "rotate") {
          applyPreview(
            rotateLayerTransform(
              drag.start,
              drag.centerX,
              drag.centerY,
              drag.startAngleDeg,
              pointerAngleDeg(drag.centerX, drag.centerY, pt.x, pt.y)
            )
          );
          return;
        }

        const worldDx = pt.x - drag.startWorldX;
        const worldDy = pt.y - drag.startWorldY;
        const rad = (-drag.start.rotationDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const localDx = worldDx * cos - worldDy * sin;
        const localDy = worldDx * sin + worldDy * cos;

        applyPreview(
          resizeLayerTransform(
            drag.start,
            drag.handle,
            localDx,
            localDy,
            moveEvent.shiftKey
          )
        );
      };

      const onPointerEnd = (endEvent: PointerEvent) => {
        endEvent.preventDefault();
        finishDrag(true);
      };

      const onPointerAbort = (endEvent: PointerEvent) => {
        endEvent.preventDefault();
        finishDrag(false);
      };

      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("pointerup", onPointerEnd, { passive: false });
      window.addEventListener("pointercancel", onPointerAbort, {
        passive: false,
      });

      removeWindowListenersRef.current = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerEnd);
        window.removeEventListener("pointercancel", onPointerAbort);
      };
    },
    [applyPreview, finishDrag, onTransformStart, renderScale, setDragging, worldPointFromClient]
  );

  useEffect(() => {
    return () => {
      removeWindowListenersRef.current?.();
    };
  }, []);

  const startMove = useCallback(
    (event: React.PointerEvent) => {
      beginDrag(event, (pt) => ({
        kind: "move",
        start: previewRef.current,
        startWorldX: pt.x,
        startWorldY: pt.y,
      }));
    },
    [beginDrag]
  );

  const startResize = useCallback(
    (event: React.PointerEvent, handle: LayerResizeHandle) => {
      beginDrag(event, (pt) => ({
        kind: "resize",
        handle,
        start: previewRef.current,
        startWorldX: pt.x,
        startWorldY: pt.y,
      }));
    },
    [beginDrag]
  );

  const startRotate = useCallback(
    (event: React.PointerEvent) => {
      beginDrag(event, (pt) => {
        const center = layerCenter(previewRef.current);
        return {
          kind: "rotate",
          start: previewRef.current,
          centerX: center.x,
          centerY: center.y,
          startAngleDeg: pointerAngleDeg(center.x, center.y, pt.x, pt.y),
        };
      });
    },
    [beginDrag]
  );

  const initial = toTransformState(content);
  const initialDisplayW = pixelMode
    ? Math.round(initial.width * renderScale)
    : initial.width * renderScale;
  const initialDisplayH = pixelMode
    ? Math.round(initial.height * renderScale)
    : initial.height * renderScale;
  const cx = (initial.offsetX + initial.width / 2) * renderScale;
  const cy = (initial.offsetY + initial.height / 2) * renderScale;

  return (
    <div
      ref={surfaceRef}
      className={cn("absolute inset-0 z-20 touch-none select-none")}
    >
      <div
        ref={boxRef}
        className="absolute border-2 border-solid border-sky-400 shadow-md"
        style={{
          left: cx,
          top: cy,
          width: initialDisplayW,
          height: initialDisplayH,
          transform: `translate(-50%, -50%) rotate(${initial.rotationDeg}deg)`,
          willChange: "left, top, width, height, transform",
        }}
      >
        <div
          className="absolute inset-0 cursor-grab overflow-hidden"
          onPointerDown={startMove}
        >
          <canvas
            ref={canvasRef}
            className="pointer-events-none block size-full"
            style={{ imageRendering: pixelMode ? "pixelated" : "auto" }}
          />
        </div>

        {HANDLES.map((handle) => (
          <div
            key={handle}
            className={cn(
              "absolute z-10 h-2.5 w-2.5 rounded-sm border border-black/70 bg-white",
              HANDLE_CLASS[handle]
            )}
            onPointerDown={(event) => startResize(event, handle)}
          />
        ))}

        <div
          className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)]"
          onPointerDown={startRotate}
        >
          <div className="h-3 w-3 cursor-grab rounded-full border border-black/70 bg-white" />
          <div className="mx-auto h-3 w-px bg-sky-400" />
        </div>
      </div>
    </div>
  );
}
