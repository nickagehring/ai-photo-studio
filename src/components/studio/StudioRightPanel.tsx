"use client";

import { useCallback, useRef } from "react";
import { StudioAdjustmentProperties } from "@/components/studio/StudioAdjustmentProperties";
import { StudioDrawProperties } from "@/components/studio/StudioDrawProperties";
import { StudioSelectionActions } from "@/components/studio/StudioSelectionActions";
import { StudioSelectionProperties } from "@/components/studio/StudioSelectionProperties";
import { StudioLayersPanel } from "@/components/studio/StudioLayersPanel";
import { StudioToolsPanel } from "@/components/studio/StudioToolsPanel";
import { VerticalSplitHandle } from "@/components/studio/VerticalSplitHandle";
import { isMovableLayer } from "@/lib/studioLayerModel";
import type { StudioLayer } from "@/lib/studioLayerModel";
import type { StudioLayerContentById } from "@/lib/studioLayerContent";
import type {
  HueSaturationValues,
  SharpenValues,
  StudioAdjustmentToolId,
  VibranceValues,
} from "@/lib/studioImageAdjustments";
import {
  hasSelection,
  type SelectionMask,
  type StudioSelectionSettings,
} from "@/lib/studioSelectionModel";
import type { StudioSelectionToolId } from "@/lib/studioSelectionTools";
import type { StudioDrawSettings } from "@/lib/studioDrawModel";
import type { StudioDrawToolId } from "@/lib/studioDrawTools";
import {
  clampToolsPanelRatio,
  PROPERTIES_PANEL_MIN_PX,
  SPLIT_HANDLE_PX,
  TOOLS_PANEL_MIN_PX,
} from "@/lib/splitPane";

export function StudioRightPanel({
  open = true,
  layers,
  layerContents,
  activeLayerId,
  activeToolId,
  adjustmentToolId,
  selectionToolId,
  drawToolId,
  drawSettings,
  hueSaturation,
  vibrance,
  sharpen,
  selectionSettings,
  selectionMask,
  layerLocked = false,
  selectionBusy = false,
  selectionActionError = null,
  toolsPanelRatio,
  onToolsPanelRatioChange,
  onSelectLayer,
  onToggleLayerVisible,
  onToggleLayerLocked,
  onLayerOpacityChange,
  onRenameLayer,
  onSelectTool,
  onHueSaturationChange,
  onVibranceChange,
  onSharpenChange,
  onSelectionSettingsChange,
  onDrawSettingsChange,
  onDeselect,
  onSelectSubject,
  onCropToSelection,
  onDeleteSelection,
  onDeletePastedLayer,
  onInvertSelection,
  onCopySelection,
  onPaste,
}: {
  open?: boolean;
  layers: StudioLayer[];
  layerContents: StudioLayerContentById;
  activeLayerId: string | null;
  activeToolId: string | null;
  adjustmentToolId: StudioAdjustmentToolId | null;
  selectionToolId: StudioSelectionToolId | null;
  drawToolId: StudioDrawToolId | null;
  drawSettings: StudioDrawSettings;
  hueSaturation: HueSaturationValues;
  vibrance: VibranceValues;
  sharpen: SharpenValues;
  selectionSettings: StudioSelectionSettings;
  selectionMask: SelectionMask | null;
  layerLocked?: boolean;
  selectionBusy?: boolean;
  selectionActionError?: string | null;
  toolsPanelRatio: number;
  onToolsPanelRatioChange: (ratio: number) => void;
  onSelectLayer: (layerId: string) => void;
  onToggleLayerVisible: (layerId: string) => void;
  onToggleLayerLocked: (layerId: string) => void;
  onLayerOpacityChange: (layerId: string, opacity: number) => void;
  onRenameLayer?: (layerId: string, name: string) => void;
  onSelectTool: (toolId: string) => void;
  onHueSaturationChange: (values: HueSaturationValues) => void;
  onVibranceChange: (values: VibranceValues) => void;
  onSharpenChange: (values: SharpenValues) => void;
  onSelectionSettingsChange: (settings: StudioSelectionSettings) => void;
  onDrawSettingsChange: (settings: StudioDrawSettings) => void;
  onDeselect: () => void;
  onSelectSubject: () => void;
  onCropToSelection: () => void;
  onDeleteSelection: () => void;
  onDeletePastedLayer?: () => void;
  onInvertSelection: () => void;
  onCopySelection: () => void;
  onPaste: () => void;
}) {
  const splitRef = useRef<HTMLDivElement>(null);

  const setToolsPanelRatioFromPointer = useCallback(
    (containerHeight: number, pointerY: number) => {
      onToolsPanelRatioChange(clampToolsPanelRatio(containerHeight, pointerY));
    },
    [onToolsPanelRatioChange]
  );

  if (!open) return null;

  const deletePastedLayer = isMovableLayer(layers, activeLayerId);

  return (
    <aside className="flex h-full min-h-0 w-full shrink-0 flex-col overflow-hidden bg-background">
      <div ref={splitRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          className="flex min-h-0 shrink-0 flex-col overflow-hidden"
          style={{
            height: `${toolsPanelRatio * 100}%`,
            minHeight: TOOLS_PANEL_MIN_PX,
            maxHeight: `calc(100% - ${PROPERTIES_PANEL_MIN_PX + SPLIT_HANDLE_PX}px)`,
          }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 pt-2">
            <StudioToolsPanel
              activeToolId={activeToolId}
              onSelectTool={onSelectTool}
            />
          </div>
        </div>

        <VerticalSplitHandle
          containerRef={splitRef}
          onRatioFromPointer={setToolsPanelRatioFromPointer}
        />

        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{ minHeight: PROPERTIES_PANEL_MIN_PX }}
        >
          <div className="flex min-h-0 flex-1 flex-col bg-background">
            <div className="border-b border-[var(--wire-border)] px-2 py-1 text-[9px] font-medium uppercase text-muted-foreground">
              Properties
            </div>
            <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-2">
              <StudioAdjustmentProperties
                toolId={adjustmentToolId}
                hueSaturation={hueSaturation}
                vibrance={vibrance}
                sharpen={sharpen}
                disabled={layerLocked}
                onHueSaturationChange={onHueSaturationChange}
                onVibranceChange={onVibranceChange}
                onSharpenChange={onSharpenChange}
              />
              <StudioSelectionProperties
                toolId={selectionToolId}
                settings={selectionSettings}
                mask={selectionMask}
                disabled={layerLocked}
                busy={selectionBusy}
                onSettingsChange={onSelectionSettingsChange}
                onDeselect={onDeselect}
                onSelectSubject={onSelectSubject}
              />
              <div className={drawToolId ? "mt-2" : undefined}>
                <StudioDrawProperties
                  toolId={drawToolId}
                  settings={drawSettings}
                  disabled={layerLocked}
                  onSettingsChange={onDrawSettingsChange}
                />
              </div>
              <div className={selectionToolId ? "mt-2" : undefined}>
                <StudioSelectionActions
                  mask={selectionMask}
                  disabled={layerLocked}
                  busy={selectionBusy}
                  actionError={selectionActionError}
                  deletePastedLayer={deletePastedLayer}
                  onCropToSelection={onCropToSelection}
                  onDeleteSelection={onDeleteSelection}
                  onInvertSelection={onInvertSelection}
                  onCopySelection={onCopySelection}
                  onPaste={onPaste}
                  onDeselect={onDeselect}
                />
              </div>
              <div
                className={
                  adjustmentToolId ||
                  drawToolId ||
                  selectionToolId ||
                  hasSelection(selectionMask)
                    ? "mt-2"
                    : undefined
                }
              >
                <StudioLayersPanel
                layers={layers}
                contentsByLayerId={layerContents}
                activeLayerId={activeLayerId}
                onSelectLayer={onSelectLayer}
                onToggleVisible={onToggleLayerVisible}
                onToggleLocked={onToggleLayerLocked}
                onOpacityChange={onLayerOpacityChange}
                onRenameLayer={onRenameLayer}
                onDeleteLayer={
                  onDeletePastedLayer
                    ? () => onDeletePastedLayer()
                    : undefined
                }
              />
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
