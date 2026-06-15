"use client";

import { WireButton } from "@/components/ui/wire-button";
import {
  hasSelection,
  maskPixelCount,
  type SelectionMask,
} from "@/lib/studioSelectionModel";

export function StudioSelectionActions({
  mask,
  disabled = false,
  busy = false,
  actionError,
  onCropToSelection,
  onDeleteSelection,
  deletePastedLayer = false,
  onInvertSelection,
  onCopySelection,
  onPaste,
  onDeselect,
}: {
  mask: SelectionMask | null;
  disabled?: boolean;
  busy?: boolean;
  actionError?: string | null;
  onCropToSelection: () => void;
  onDeleteSelection: () => void;
  deletePastedLayer?: boolean;
  onInvertSelection: () => void;
  onCopySelection: () => void;
  onPaste: () => void;
  onDeselect: () => void;
}) {
  if (!hasSelection(mask)) return null;

  const selectedPixels = maskPixelCount(mask);

  return (
    <div className="space-y-2 rounded border border-[var(--wire-border)] bg-background p-2">
      <p className="text-[9px] font-medium uppercase text-muted-foreground">
        Selection Actions
      </p>

      <p className="text-[10px] text-muted-foreground">
        {selectedPixels.toLocaleString()} px selected
      </p>

      <div className="grid grid-cols-2 gap-1.5">
        <WireButton
          className="h-7 px-2 text-[10px]"
          disabled={disabled || busy}
          onClick={onCropToSelection}
        >
          Crop to Selection
        </WireButton>
        <WireButton
          className="h-7 px-2 text-[10px]"
          disabled={disabled || busy}
          onClick={onDeleteSelection}
        >
          {deletePastedLayer ? "Delete layer" : "Delete"}
        </WireButton>
        <WireButton
          className="h-7 px-2 text-[10px]"
          disabled={disabled || busy}
          onClick={onInvertSelection}
        >
          Invert
        </WireButton>
        <WireButton
          className="h-7 px-2 text-[10px]"
          disabled={disabled || busy}
          onClick={onCopySelection}
        >
          Copy
        </WireButton>
        <WireButton
          className="h-7 px-2 text-[10px]"
          disabled={disabled || busy}
          onClick={onPaste}
        >
          Paste
        </WireButton>
      </div>

      <WireButton
        className="h-7 w-full text-[10px]"
        disabled={disabled || busy}
        onClick={onDeselect}
      >
        Deselect
      </WireButton>

      {actionError ? (
        <p className="text-[10px] text-red-600">{actionError}</p>
      ) : null}

      <p className="text-[10px] text-muted-foreground">
        Delete/Backspace removes the pasted layer or clears selected pixels ·
        Ctrl/Cmd+C copy · Ctrl/Cmd+V paste onto image · Ctrl/Cmd+D deselect
      </p>
    </div>
  );
}
