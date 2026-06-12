"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { clampStudioImageZoom } from "@/lib/studioImageViewport";
import { cn } from "@/lib/utils";

export function StudioImageStatusBar({
  zoom,
  width,
  height,
  onZoomChange,
  className,
}: {
  zoom: number;
  width: number;
  height: number;
  onZoomChange: (zoom: number) => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const zoomPct = Math.round(zoom * 100);

  const startEditing = useCallback(() => {
    setDraft(String(zoomPct));
    setEditing(true);
  }, [zoomPct]);

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  const commitDraft = useCallback(() => {
    const parsed = Number.parseFloat(draft.replace(/%/g, "").trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      onZoomChange(clampStudioImageZoom(parsed / 100));
    }
    setEditing(false);
  }, [draft, onZoomChange]);

  const cancelEditing = useCallback(() => {
    setEditing(false);
  }, []);

  return (
    <div
      className={cn(
        "flex h-6 shrink-0 items-center gap-3 border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90",
        className
      )}
    >
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitDraft();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              cancelEditing();
            }
          }}
          className="h-5 w-14 rounded border border-white/20 bg-[#1e1e1e] px-1 text-center text-[11px] tabular-nums text-white outline-none focus:border-white/40"
          aria-label="Zoom percentage"
        />
      ) : (
        <button
          type="button"
          title="Click to edit zoom. Ctrl + scroll to zoom in or out."
          className="min-w-[2.75rem] rounded px-0.5 text-left tabular-nums hover:bg-white/10"
          onClick={startEditing}
        >
          {zoomPct}%
        </button>
      )}

      <span className="tabular-nums text-white/75">
        {width} px × {height} px
      </span>

      <button
        type="button"
        title="Document info"
        className="flex h-5 w-5 items-center justify-center rounded text-white/50 hover:bg-white/10 hover:text-white/80"
        aria-label="Document info"
      >
        <ChevronRight className="h-3 w-3" strokeWidth={2.5} />
      </button>
    </div>
  );
}
