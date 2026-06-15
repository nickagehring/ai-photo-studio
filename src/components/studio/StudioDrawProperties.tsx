"use client";

import {
  DEFAULT_DRAW_SETTINGS,
  defaultDrawSettingsForTool,
  type StudioDrawSettings,
} from "@/lib/studioDrawModel";
import {
  drawToolLabel,
  isImplementedDrawToolId,
  type StudioDrawToolId,
} from "@/lib/studioDrawTools";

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

function toolHint(
  toolId: StudioDrawToolId,
  disabled: boolean,
  settings: StudioDrawSettings
): string {
  if (disabled) return "Unlock the active layer to use this tool.";

  switch (toolId) {
    case "brush":
      return "Paint on the canvas. A new Draw layer is created on the first stroke.";
    case "eraser":
      return settings.eraserPixelMode
        ? "Erase strokes on the active Draw layer. Create or select a Draw layer first."
        : "Click a pasted or Draw layer on the canvas to delete it.";
    case "clone-stamp":
      return "Alt+click to set the source, then drag to clone. Paints onto a Draw layer.";
    case "spot-heal":
      return "Paint over blemishes to heal. Changes are applied to the flattened image.";
    case "remove":
      return "Paint over objects to remove them. Uses stronger healing than Spot Healing.";
    case "generative-fill":
      return "Make a selection, describe a fill, then click Apply in the image pane.";
  }
}

export function StudioDrawProperties({
  toolId,
  settings,
  disabled = false,
  onSettingsChange,
}: {
  toolId: StudioDrawToolId | null;
  settings: StudioDrawSettings;
  disabled?: boolean;
  onSettingsChange: (settings: StudioDrawSettings) => void;
}) {
  if (!toolId) return null;

  if (!isImplementedDrawToolId(toolId)) {
    return null;
  }

  const defaults = defaultDrawSettingsForTool(toolId);
  const showColor = toolId === "brush";
  const showHardness = toolId === "clone-stamp";
  const showOpacity =
    toolId !== "spot-heal" &&
    toolId !== "remove" &&
    (toolId !== "eraser" || settings.eraserPixelMode);
  const showBrushSize =
    toolId !== "generative-fill" &&
    (toolId !== "eraser" || settings.eraserPixelMode);
  const showPrompt = toolId === "generative-fill";
  const showEraserMode = toolId === "eraser";

  return (
    <div className="space-y-2 rounded border border-[var(--wire-border)] bg-background p-2">
      <p className="text-[9px] font-medium uppercase text-muted-foreground">
        {drawToolLabel(toolId)}
      </p>

      {showEraserMode ? (
        <label className="flex items-center gap-2 text-[10px] text-foreground">
          <input
            type="checkbox"
            checked={settings.eraserPixelMode}
            disabled={disabled}
            onChange={(event) =>
              onSettingsChange({
                ...settings,
                eraserPixelMode: event.target.checked,
              })
            }
            className="accent-[var(--wire-accent)]"
          />
          Pixel eraser
        </label>
      ) : null}

      {showBrushSize ? (
        <SliderField
          label="Size"
          value={settings.brushSize}
          min={1}
          max={200}
          disabled={disabled}
          format={(value) => `${value}px`}
          onChange={(brushSize) => onSettingsChange({ ...settings, brushSize })}
        />
      ) : null}

      {showOpacity ? (
        <SliderField
          label="Opacity"
          value={settings.opacity}
          min={1}
          max={100}
          disabled={disabled}
          format={(value) => `${value}%`}
          onChange={(opacity) => onSettingsChange({ ...settings, opacity })}
        />
      ) : null}

      {showHardness ? (
        <SliderField
          label="Hardness"
          value={settings.hardness}
          min={0}
          max={100}
          disabled={disabled}
          format={(value) => `${value}`}
          onChange={(hardness) => onSettingsChange({ ...settings, hardness })}
        />
      ) : null}

      {showColor ? (
        <label className="block text-[10px] text-foreground">
          Color
          <div className="mt-1 flex items-center gap-2">
            <input
              type="color"
              value={settings.color}
              disabled={disabled}
              onChange={(event) =>
                onSettingsChange({ ...settings, color: event.target.value })
              }
              className="h-7 w-full min-w-0 cursor-pointer rounded border border-[var(--wire-border)] bg-background p-0.5"
            />
          </div>
        </label>
      ) : null}

      {showPrompt ? (
        <label className="block text-[10px] text-foreground">
          Prompt
          <textarea
            value={settings.prompt}
            disabled={disabled}
            rows={3}
            placeholder="Describe what to generate in the selection…"
            onChange={(event) =>
              onSettingsChange({ ...settings, prompt: event.target.value })
            }
            className="mt-1 w-full resize-none rounded border border-[var(--wire-border)] bg-background px-2 py-1 text-[10px] outline-none focus:border-[var(--wire-active-border)]"
          />
        </label>
      ) : null}

      <p className="text-[10px] text-muted-foreground">
        {toolHint(toolId, disabled, settings)}
      </p>

      {JSON.stringify(settings) === JSON.stringify(defaults) ? null : (
        <button
          type="button"
          className="text-[10px] text-muted-foreground underline-offset-2 hover:underline"
          disabled={disabled}
          onClick={() => onSettingsChange(defaults)}
        >
          Reset tool settings
        </button>
      )}
    </div>
  );
}
