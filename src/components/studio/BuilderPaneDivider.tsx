"use client";

import { useCallback, useRef } from "react";
import { splitHandleClassName } from "@/lib/splitPane";
import { cn } from "@/lib/utils";

export function BuilderPaneDivider({
  onResize,
  onReset,
  className,
}: {
  onResize: (deltaPx: number) => void;
  /** Double-click restores an even split. */
  onReset?: () => void;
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
      onDoubleClick={(e) => {
        e.preventDefault();
        onReset?.();
      }}
      className={cn(
        splitHandleClassName("vertical"),
        "relative before:absolute before:inset-y-0 before:-left-1 before:-right-1 before:content-['']",
        className
      )}
      title="Drag to resize · double-click for 50/50"
    />
  );
}
