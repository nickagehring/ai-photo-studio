"use client";

import { useCallback, useRef } from "react";
import { splitHandleClassName } from "@/lib/splitPane";
import { cn } from "@/lib/utils";

export function BuilderPaneDivider({
  onResize,
  className,
}: {
  onResize: (deltaPx: number) => void;
  className?: string;
}) {
  const dragging = useRef(false);
  const lastX = useRef(0);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      dragging.current = true;
      lastX.current = e.clientX;

      const onMove = (ev: PointerEvent) => {
        if (!dragging.current) return;
        const delta = ev.clientX - lastX.current;
        lastX.current = ev.clientX;
        if (delta !== 0) onResize(delta);
      };

      const onUp = () => {
        dragging.current = false;
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onUp);
      };

      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onUp);
    },
    [onResize]
  );

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panels"
      onPointerDown={onPointerDown}
      className={cn(splitHandleClassName("vertical"), className)}
      title="Drag to resize"
    />
  );
}
