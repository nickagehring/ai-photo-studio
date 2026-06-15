"use client";

import { ClipboardCopy, ClipboardPaste, Redo2, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function StudioEditToolbar({
  canUndo,
  canRedo,
  canCopy,
  canPaste,
  onUndo,
  onRedo,
  onCopy,
  onPaste,
  className,
}: {
  canUndo: boolean;
  canRedo: boolean;
  canCopy: boolean;
  canPaste: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCopy: () => void;
  onPaste: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo"
        title="Undo (Ctrl+Z)"
        className="flex size-6 items-center justify-center rounded border border-transparent text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Undo2 className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Redo"
        title="Redo (Ctrl+Shift+Z)"
        className="flex size-6 items-center justify-center rounded border border-transparent text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Redo2 className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onCopy}
        disabled={!canCopy}
        aria-label="Copy"
        title="Copy (Ctrl+C)"
        className="flex size-6 items-center justify-center rounded border border-transparent text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ClipboardCopy className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onPaste}
        disabled={!canPaste}
        aria-label="Paste"
        title="Paste onto image (Ctrl+V)"
        className="flex size-6 items-center justify-center rounded border border-transparent text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ClipboardPaste className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
