"use client";

import { useCallback, useRef, useState } from "react";
import { StudioLayersPanel } from "@/components/studio/StudioLayersPanel";
import { StudioToolsPanel } from "@/components/studio/StudioToolsPanel";
import { VerticalSplitHandle } from "@/components/studio/VerticalSplitHandle";
import type { StudioLayer } from "@/lib/studioLayerModel";
import {
  clampToolsPanelRatio,
  PROPERTIES_PANEL_MIN_PX,
  SPLIT_HANDLE_PX,
  TOOLS_PANEL_MIN_PX,
} from "@/lib/splitPane";

export function StudioRightPanel({
  open = true,
  layers,
  activeLayerId,
  activeToolId,
  onSelectLayer,
  onToggleLayerVisible,
  onToggleLayerLocked,
  onLayerOpacityChange,
  onSelectTool,
}: {
  open?: boolean;
  layers: StudioLayer[];
  activeLayerId: string | null;
  activeToolId: string | null;
  onSelectLayer: (layerId: string) => void;
  onToggleLayerVisible: (layerId: string) => void;
  onToggleLayerLocked: (layerId: string) => void;
  onLayerOpacityChange: (layerId: string, opacity: number) => void;
  onSelectTool: (toolId: string) => void;
}) {
  const splitRef = useRef<HTMLDivElement>(null);
  const [toolsPanelRatio, setToolsPanelRatio] = useState(0.55);

  const setToolsPanelRatioFromPointer = useCallback(
    (containerHeight: number, pointerY: number) => {
      setToolsPanelRatio(clampToolsPanelRatio(containerHeight, pointerY));
    },
    []
  );

  if (!open) return null;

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
              <StudioLayersPanel
                layers={layers}
                activeLayerId={activeLayerId}
                onSelectLayer={onSelectLayer}
                onToggleVisible={onToggleLayerVisible}
                onToggleLocked={onToggleLayerLocked}
                onOpacityChange={onLayerOpacityChange}
              />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
