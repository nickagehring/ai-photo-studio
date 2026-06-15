"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Lock, LockOpen, Trash2 } from "lucide-react";
import { StudioLayerThumbnail } from "@/components/studio/StudioLayerThumbnail";
import type { StudioLayer } from "@/lib/studioLayerModel";
import { isMovableLayer } from "@/lib/studioLayerModel";
import type { StudioLayerContentById } from "@/lib/studioLayerContent";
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

function LayerNameEditor({
  initialName,
  onCommit,
  onCancel,
}: {
  initialName: string;
  onCommit: (name: string) => void;
  onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(initialName);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const commit = useCallback(() => {
    const trimmed = draft.trim();
    if (trimmed) {
      onCommit(trimmed);
    } else {
      onCancel();
    }
  }, [draft, onCancel, onCommit]);

  return (
    <input
      ref={inputRef}
      type="text"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
      className="w-full rounded border border-[var(--wire-active-border)] bg-background px-1 py-0 text-[10px] font-medium leading-tight outline-none"
      aria-label="Layer name"
    />
  );
}

function StudioLayerRow({
  layer,
  active,
  thumbnailUrl,
  renaming,
  onSelect,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onToggleVisible,
  onToggleLocked,
}: {
  layer: StudioLayer;
  active: boolean;
  thumbnailUrl?: string | null;
  renaming: boolean;
  onSelect: () => void;
  onStartRename: () => void;
  onCommitRename: (name: string) => void;
  onCancelRename: () => void;
  onToggleVisible: () => void;
  onToggleLocked: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-px rounded border",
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
          onToggleVisible();
        }}
        className="flex size-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        {layer.visible ? (
          <Eye className="size-2.5" aria-hidden />
        ) : (
          <EyeOff className="size-2.5 opacity-50" aria-hidden />
        )}
      </button>
      <button
        type="button"
        aria-label={layer.locked ? "Unlock layer" : "Lock layer"}
        onClick={(event) => {
          event.stopPropagation();
          onToggleLocked();
        }}
        className="flex size-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        {layer.locked ? (
          <Lock className="size-2.5" aria-hidden />
        ) : (
          <LockOpen className="size-2.5 opacity-60" aria-hidden />
        )}
      </button>
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-1 py-0.5 pl-0.5 pr-1 text-left"
      >
        <div className="min-w-0 flex-1 leading-none">
          {renaming ? (
            <LayerNameEditor
              initialName={layer.name}
              onCommit={onCommitRename}
              onCancel={onCancelRename}
            />
          ) : (
            <span
              className="block truncate text-[10px] font-medium leading-tight"
              onDoubleClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onStartRename();
              }}
              title={`${layer.name} — double-click to rename`}
            >
              {layer.name}
            </span>
          )}
        </div>
        <StudioLayerThumbnail dataUrl={thumbnailUrl} alt={layer.name} />
      </button>
    </div>
  );
}

export function StudioLayersPanel({
  layers,
  contentsByLayerId,
  activeLayerId,
  onSelectLayer,
  onToggleVisible,
  onToggleLocked,
  onOpacityChange,
  onRenameLayer,
  onDeleteLayer,
}: {
  layers: StudioLayer[];
  contentsByLayerId: StudioLayerContentById;
  activeLayerId: string | null;
  onSelectLayer: (layerId: string) => void;
  onToggleVisible: (layerId: string) => void;
  onToggleLocked: (layerId: string) => void;
  onOpacityChange: (layerId: string, opacity: number) => void;
  onRenameLayer?: (layerId: string, name: string) => void;
  onDeleteLayer?: (layerId: string) => void;
}) {
  const activeLayer = layers.find((layer) => layer.id === activeLayerId);
  const activeLayerDeletable = isMovableLayer(layers, activeLayerId);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);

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
        <ul className="max-h-48 overflow-y-auto p-0.5">
          {[...layers].reverse().map((layer) => {
            const active = layer.id === activeLayerId;
            const content = contentsByLayerId[layer.id];
            return (
              <li key={layer.id} className="mb-px last:mb-0">
                <StudioLayerRow
                  layer={layer}
                  active={active}
                  thumbnailUrl={content?.dataUrl}
                  renaming={renamingLayerId === layer.id}
                  onSelect={() => onSelectLayer(layer.id)}
                  onStartRename={() => {
                    if (!layer.locked) {
                      setRenamingLayerId(layer.id);
                    }
                  }}
                  onCommitRename={(name) => {
                    onRenameLayer?.(layer.id, name);
                    setRenamingLayerId(null);
                  }}
                  onCancelRename={() => setRenamingLayerId(null)}
                  onToggleVisible={() => onToggleVisible(layer.id)}
                  onToggleLocked={() => onToggleLocked(layer.id)}
                />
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
