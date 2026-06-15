"use client";

import {
  type HueSaturationValues,
  type SharpenValues,
  type StudioAdjustmentToolId,
  type VibranceValues,
} from "@/lib/studioImageAdjustments";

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

export function StudioAdjustmentProperties({
  toolId,
  hueSaturation,
  vibrance,
  sharpen,
  disabled = false,
  onHueSaturationChange,
  onVibranceChange,
  onSharpenChange,
}: {
  toolId: StudioAdjustmentToolId | null;
  hueSaturation: HueSaturationValues;
  vibrance: VibranceValues;
  sharpen: SharpenValues;
  disabled?: boolean;
  onHueSaturationChange: (values: HueSaturationValues) => void;
  onVibranceChange: (values: VibranceValues) => void;
  onSharpenChange: (values: SharpenValues) => void;
}) {
  if (!toolId) return null;

  return (
    <div className="space-y-2 rounded border border-[var(--wire-border)] bg-background p-2">
      <p className="text-[9px] font-medium uppercase text-muted-foreground">
        Adjustments
      </p>

      <div className="space-y-2">
        <SliderField
          label="Hue"
          value={hueSaturation.hue}
          min={-180}
          max={180}
          disabled={disabled}
          format={(value) => `${value > 0 ? "+" : ""}${value}°`}
          onChange={(hue) => onHueSaturationChange({ ...hueSaturation, hue })}
        />
        <SliderField
          label="Saturation"
          value={hueSaturation.saturation}
          min={-100}
          max={100}
          disabled={disabled}
          format={(value) => `${value > 0 ? "+" : ""}${value}`}
          onChange={(saturation) =>
            onHueSaturationChange({ ...hueSaturation, saturation })
          }
        />
        <SliderField
          label="Vibrance"
          value={vibrance.amount}
          min={-100}
          max={100}
          disabled={disabled}
          format={(value) => `${value > 0 ? "+" : ""}${value}`}
          onChange={(amount) => onVibranceChange({ amount })}
        />
        <SliderField
          label="Sharpen"
          value={sharpen.amount}
          min={0}
          max={100}
          disabled={disabled}
          format={(value) => `${value}`}
          onChange={(amount) => onSharpenChange({ amount })}
        />
      </div>

      <p className="text-[10px] text-muted-foreground">
        {disabled
          ? "Unlock the active layer to adjust."
          : "Use Apply in the image pane to commit changes."}
      </p>
    </div>
  );
}
