"use client";

import { WireButton } from "@/components/ui/wire-button";
import {
  DEFAULT_SELECTION_SETTINGS,
  maskPixelCount,
  type SelectionMask,
  type StudioSelectionSettings,
} from "@/lib/studioSelectionModel";
import {
  selectionToolLabel,
  type StudioSelectionToolId,
} from "@/lib/studioSelectionTools";

function SliderField({
  label,
  value,
  min,
  max,
  disabled,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-[10px] text-foreground">
      {label}
      <div className="mt-1 flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-1.5 min-w-0 flex-1 accent-[var(--wire-accent)]"
        />
        <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
          {format(value)}
        </span>
      </div>
    </label>
  );
}

export function StudioSelectionProperties({
  toolId,
  settings,
  mask,
  disabled = false,
  busy = false,
  onSettingsChange,
  onDeselect,
  onSelectSubject,
}: {
  toolId: StudioSelectionToolId | null;
  settings: StudioSelectionSettings;
  mask: SelectionMask | null;
  disabled?: boolean;
  busy?: boolean;
  onSettingsChange: (settings: StudioSelectionSettings) => void;
  onDeselect: () => void;
  onSelectSubject: () => void;
}) {
  if (!toolId) return null;

  const selectedPixels = maskPixelCount(mask);

  return (
    <div className="space-y-2 rounded border border-[var(--wire-border)] bg-background p-2">
      <p className="text-[9px] font-medium uppercase text-muted-foreground">
        {selectionToolLabel(toolId)}
      </p>

      {toolId === "magic-wand" || toolId === "quick-selection" ? (
        <SliderField
          label="Tolerance"
          value={settings.tolerance}
          min={0}
          max={100}
          disabled={disabled || busy}
          format={(value) => `${value}`}
          onChange={(tolerance) => onSettingsChange({ ...settings, tolerance })}
        />
      ) : null}

      {toolId === "quick-selection" ? (
        <SliderField
          label="Brush size"
          value={settings.brushSize}
          min={4}
          max={200}
          disabled={disabled || busy}
          format={(value) => `${value}px`}
          onChange={(brushSize) => onSettingsChange({ ...settings, brushSize })}
        />
      ) : null}

      {toolId === "select-subject" ? (
        <WireButton
          className="h-7 w-full text-[10px]"
          active
          disabled={disabled || busy}
          onClick={onSelectSubject}
        >
          {busy ? "Detecting…" : "Select Subject"}
        </WireButton>
      ) : null}

      <div className="space-y-1 text-[10px] text-muted-foreground">
        <p>
          {selectedPixels > 0
            ? `${selectedPixels.toLocaleString()} px selected`
            : "No selection"}
        </p>
        <p>Shift add · Alt subtract · Shift+Alt intersect</p>
        {toolId === "rect-select" || toolId === "ellipse-select" ? (
          <p>Hold Shift while dragging to constrain proportions.</p>
        ) : null}
        {toolId === "lasso" ? (
          <p>Drag to draw a freehand selection.</p>
        ) : null}
        {toolId === "magic-wand" ? (
          <p>Click a color region to select similar pixels.</p>
        ) : null}
        {toolId === "quick-selection" ? (
          <p>Paint over areas to expand the selection.</p>
        ) : null}
      </div>

      <WireButton
        className="h-7 w-full text-[10px]"
        disabled={disabled || busy || selectedPixels === 0}
        onClick={onDeselect}
      >
        Deselect
      </WireButton>

      {settings.tolerance === DEFAULT_SELECTION_SETTINGS.tolerance &&
      settings.brushSize === DEFAULT_SELECTION_SETTINGS.brushSize ? null : (
        <button
          type="button"
          className="text-[10px] text-muted-foreground underline-offset-2 hover:underline"
          disabled={disabled || busy}
          onClick={() => onSettingsChange(DEFAULT_SELECTION_SETTINGS)}
        >
          Reset tool settings
        </button>
      )}
    </div>
  );
}
