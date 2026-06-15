"use client";

import { Eye, EyeOff, Lock, LockOpen, Trash2 } from "lucide-react";
import type { StudioLayer } from "@/lib/studioLayerModel";
import { isMovableLayer } from "@/lib/studioLayerModel";
import { WireButton } from "@/components/ui/wire-button";
import { cn } from "@/lib/utils";

function layerKindLabel(kind: StudioLayer["kind"]): string {
  switch (kind) {
    case "image":
      return "Image";
    case "adjustment":
      return "Adjustment";
    case "drawing":
      return "Drawing";
  }
}

export function StudioLayersPanel({
  layers,
  activeLayerId,
  onSelectLayer,
  onToggleVisible,
  onToggleLocked,
  onOpacityChange,
  onDeleteLayer,
}: {
  layers: StudioLayer[];
  activeLayerId: string | null;
  onSelectLayer: (layerId: string) => void;
  onToggleVisible: (layerId: string) => void;
  onToggleLocked: (layerId: string) => void;
  onOpacityChange: (layerId: string, opacity: number) => void;
  onDeleteLayer?: (layerId: string) => void;
}) {
  const activeLayer = layers.find((layer) => layer.id === activeLayerId);
  const activeLayerDeletable = isMovableLayer(layers, activeLayerId);

  if (layers.length === 0) {
    return (
      <p className="text-[10px] text-muted-foreground">
        Upload an image to start building layers.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="rounded border border-[var(--wire-border)] bg-background">
        <div className="border-b border-[var(--wire-border)] px-2 py-1 text-[9px] font-medium uppercase text-muted-foreground">
          Layers
        </div>
        <ul className="max-h-48 overflow-y-auto p-1">
          {[...layers].reverse().map((layer) => {
            const active = layer.id === activeLayerId;
            return (
              <li key={layer.id}>
                <div
                  className={cn(
                    "flex items-center gap-0.5 rounded border",
                    active
                      ? "border-[var(--wire-active-border)] bg-[var(--wire-active-bg)] text-[var(--wire-accent-text)]"
                      : "border-transparent hover:border-[var(--wire-border)] hover:bg-[var(--wire-muted)]/50"
                  )}
                >
                  <button
                    type="button"
                    aria-label={layer.visible ? "Hide layer" : "Show layer"}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleVisible(layer.id);
                    }}
                    className="flex size-6 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    {layer.visible ? (
                      <Eye className="size-3" aria-hidden />
                    ) : (
                      <EyeOff className="size-3 opacity-50" aria-hidden />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={layer.locked ? "Unlock layer" : "Lock layer"}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleLocked(layer.id);
                    }}
                    className="flex size-6 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    {layer.locked ? (
                      <Lock className="size-3" aria-hidden />
                    ) : (
                      <LockOpen className="size-3 opacity-60" aria-hidden />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLayer(layer.id)}
                    className="min-w-0 flex-1 px-1 py-1.5 text-left"
                  >
                    <span className="block truncate text-[11px] font-medium">
                      {layer.name}
                    </span>
                    <span className="block truncate text-[9px] opacity-70">
                      {layerKindLabel(layer.kind)} · {layer.opacity}%
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {activeLayer ? (
        <div className="space-y-2 rounded border border-[var(--wire-border)] bg-background p-2">
          <p className="text-[9px] font-medium uppercase text-muted-foreground">
            Layer properties
          </p>
          <label className="block text-[10px] text-foreground">
            Opacity
            <div className="mt-1 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={100}
                value={activeLayer.opacity}
                disabled={activeLayer.locked}
                onChange={(e) =>
                  onOpacityChange(activeLayer.id, Number(e.target.value))
                }
                className="h-1.5 min-w-0 flex-1 accent-[var(--wire-accent)]"
              />
              <span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
                {activeLayer.opacity}%
              </span>
            </div>
          </label>
          <p className="text-[10px] text-muted-foreground">
            {activeLayer.locked
              ? "Layer is locked."
              : `Kind: ${layerKindLabel(activeLayer.kind)}`}
          </p>
          {activeLayerDeletable && onDeleteLayer ? (
            <WireButton
              className="h-7 w-full px-2 text-[10px]"
              disabled={activeLayer.locked}
              onClick={() => onDeleteLayer(activeLayer.id)}
            >
              <Trash2 className="mr-1 inline size-3" aria-hidden />
              Delete layer
            </WireButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
