"use client";

import { useCallback, useRef, type RefObject } from "react";
import { splitHandleClassName } from "@/lib/splitPane";

export function VerticalSplitHandle({
  containerRef,
  onRatioFromPointer,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  onRatioFromPointer: (containerHeight: number, pointerY: number) => void;
}) {
  const dragging = useRef(false);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      dragging.current = true;

      const onMove = (ev: PointerEvent) => {
        if (!dragging.current || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        onRatioFromPointer(rect.height, ev.clientY - rect.top);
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
    [containerRef, onRatioFromPointer]
  );

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize tools and properties"
      onPointerDown={onPointerDown}
      className={splitHandleClassName("horizontal")}
      title="Drag to resize"
    />
  );
}
