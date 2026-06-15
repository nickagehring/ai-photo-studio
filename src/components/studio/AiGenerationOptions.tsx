"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  GAME_ART_STYLES,
  GAME_ASSET_KINDS,
  GAME_SIZE_OPTIONS,
  GAME_VIEW_MODES,
  countActiveGenerationChoices,
  type GameArtStyle,
  type GameAssetKind,
  type GameGenerationChoices,
  type GameViewMode,
} from "@/lib/ai/gameAssetOptions";
import type { PixelPreset } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

const AUTO = "";

const SELECT_CLASS =
  "h-7 w-full rounded border border-[var(--wire-border)] bg-background px-2 text-xs outline-none focus:border-[var(--wire-active-border)]";

export type AiGenerationOptionState = {
  assetKind: GameAssetKind | typeof AUTO;
  viewMode: GameViewMode | typeof AUTO;
  artStyle: GameArtStyle | typeof AUTO;
  preset: PixelPreset | typeof AUTO;
};

export const EMPTY_AI_GENERATION_OPTIONS: AiGenerationOptionState = {
  assetKind: AUTO,
  viewMode: AUTO,
  artStyle: AUTO,
  preset: AUTO,
};

export function aiOptionsToChoices(
  options: AiGenerationOptionState
): GameGenerationChoices {
  return {
    assetKind: options.assetKind || undefined,
    viewMode: options.viewMode || undefined,
    artStyle: options.artStyle || undefined,
    preset: options.preset || undefined,
  };
}

export function AiGenerationOptions({
  value,
  onChange,
  disabled = false,
}: {
  value: AiGenerationOptionState;
  onChange: (next: AiGenerationOptionState) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const activeCount = countActiveGenerationChoices(aiOptionsToChoices(value));

  return (
    <div className="rounded border border-[var(--wire-border)] bg-[var(--wire-muted)]/30">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left disabled:opacity-60"
      >
        <span className="text-[11px] font-medium text-foreground">Options</span>
        <span className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">
            {activeCount === 0 ? "Auto" : `${activeCount} set`}
          </span>
          <ChevronDown
            className={cn(
              "size-3 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
            aria-hidden
          />
        </span>
      </button>

      {open ? (
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--wire-border)] p-2">
          <label className="block text-[10px] font-medium text-foreground">
            Type
            <select
              value={value.assetKind}
              onChange={(e) =>
                onChange({
                  ...value,
                  assetKind: e.target.value as GameAssetKind | typeof AUTO,
                })
              }
              disabled={disabled}
              className={SELECT_CLASS}
            >
              <option value={AUTO}>Auto</option>
              {GAME_ASSET_KINDS.map((kind) => (
                <option key={kind.id} value={kind.id}>
                  {kind.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[10px] font-medium text-foreground">
            View
            <select
              value={value.viewMode}
              onChange={(e) =>
                onChange({
                  ...value,
                  viewMode: e.target.value as GameViewMode | typeof AUTO,
                })
              }
              disabled={disabled}
              className={SELECT_CLASS}
            >
              <option value={AUTO}>Auto</option>
              {GAME_VIEW_MODES.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[10px] font-medium text-foreground">
            Style
            <select
              value={value.artStyle}
              onChange={(e) =>
                onChange({
                  ...value,
                  artStyle: e.target.value as GameArtStyle | typeof AUTO,
                })
              }
              disabled={disabled}
              className={SELECT_CLASS}
            >
              <option value={AUTO}>Auto</option>
              {GAME_ART_STYLES.map((style) => (
                <option key={style.id} value={style.id}>
                  {style.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[10px] font-medium text-foreground">
            Size
            <select
              value={value.preset === AUTO ? AUTO : String(value.preset)}
              onChange={(e) => {
                const next = e.target.value;
                onChange({
                  ...value,
                  preset:
                    next === AUTO ? AUTO : (Number(next) as PixelPreset),
                });
              }}
              disabled={disabled}
              className={SELECT_CLASS}
            >
              <option value={AUTO}>Auto</option>
              {GAME_SIZE_OPTIONS.map((size) => (
                <option key={size.preset} value={size.preset}>
                  {size.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );
}
