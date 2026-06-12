"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiPanel } from "@/components/studio/AiPanel";
import { BuilderPaneDivider } from "@/components/studio/BuilderPaneDivider";
import {
  IMAGE_SIDEBAR_WIDTH_PX,
  ImagesToolbarCluster,
} from "@/components/studio/ImagesToolbarCluster";
import { ImageSidebar, type StudioImage } from "@/components/studio/ImageSidebar";
import { ImagePanel } from "@/components/studio/ImagePanel";
import { StudioRightPanel } from "@/components/studio/StudioRightPanel";
import {
  TOOLS_SIDEBAR_WIDTH_PX,
  ToolsToolbarCluster,
} from "@/components/studio/ToolsToolbarCluster";
import {
  defaultLayersForImage,
  type StudioLayer,
} from "@/lib/studioLayerModel";
import { SPLIT_HANDLE_PX } from "@/lib/splitPane";
import {
  STUDIO_PANE_ACTIVE_CLASS,
  STUDIO_PANE_INACTIVE_CLASS,
} from "@/lib/studioUi";
import { cn } from "@/lib/utils";

const STUDIO_PANE_ORDER = ["ai", "image"] as const;
type StudioPaneId = (typeof STUDIO_PANE_ORDER)[number];

const PANE_LABELS: Record<StudioPaneId, string> = {
  ai: "AI",
  image: "Image",
};

const PANE_MIN_PX: Record<StudioPaneId, number> = {
  ai: 28,
  image: 48,
};

function paneMinPx(id: StudioPaneId): number {
  return PANE_MIN_PX[id];
}

function paneBudget(rowWidth: number, visibleCount: number): number {
  const dividers = Math.max(0, visibleCount - 1) * SPLIT_HANDLE_PX;
  return Math.max(0, rowWidth - dividers);
}

/** Split available row width evenly — 50/50 when both AI and Image are open. */
function equalPaneWidths(
  visible: StudioPaneId[],
  rowWidth: number
): Partial<Record<StudioPaneId, number>> {
  if (visible.length === 0 || rowWidth <= 0) return {};

  const budget = paneBudget(rowWidth, visible.length);
  if (visible.length === 1) {
    return { [visible[0]]: budget };
  }

  const half = Math.floor(budget / 2);
  return {
    [visible[0]]: half,
    [visible[1]]: budget - half,
  };
}

const DUAL_PANE_VISIBLE_KEY = "ai,image";

function dualPaneWidthsFromShare(
  rowWidth: number,
  aiShare: number
): Partial<Record<StudioPaneId, number>> {
  const budget = paneBudget(rowWidth, 2);
  const aiMin = paneMinPx("ai");
  const imageMin = paneMinPx("image");
  const clampedShare = Math.min(
    (budget - imageMin) / budget,
    Math.max(aiMin / budget, aiShare)
  );
  const ai = Math.round(budget * clampedShare);
  return { ai, image: budget - ai };
}

function fitPaneWidthsToRow(
  visible: StudioPaneId[],
  widths: Partial<Record<StudioPaneId, number>>,
  rowWidth: number
): Partial<Record<StudioPaneId, number>> {
  if (visible.length === 0 || rowWidth <= 0) return {};

  const budget = paneBudget(rowWidth, visible.length);
  const next: Partial<Record<StudioPaneId, number>> = {};
  for (const id of visible) {
    next[id] = Math.max(paneMinPx(id), widths[id] ?? paneMinPx(id));
  }

  const total = visible.reduce((sum, id) => sum + (next[id] ?? 0), 0);
  if (total > budget) {
    let excess = total - budget;
    const shrinkOrder = [...visible].sort(
      (a, b) => (next[b]! - paneMinPx(b)) - (next[a]! - paneMinPx(a))
    );
    for (const id of shrinkOrder) {
      if (excess <= 0) break;
      const room = (next[id] ?? 0) - paneMinPx(id);
      const cut = Math.min(room, excess);
      next[id] = (next[id] ?? 0) - cut;
      excess -= cut;
    }
  } else if (total < budget) {
    const last = visible[visible.length - 1]!;
    next[last] = (next[last] ?? 0) + (budget - total);
  }

  return next;
}

export function StudioWorkspace() {
  const rowRef = useRef<HTMLDivElement>(null);
  const [imagesOpen, setImagesOpen] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(true);
  const [open, setOpen] = useState<Record<StudioPaneId, boolean>>({
    ai: true,
    image: true,
  });
  const [images, setImages] = useState<StudioImage[]>([]);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [layersByImageId, setLayersByImageId] = useState<
    Record<string, StudioLayer[]>
  >({});
  const [activeLayerIdByImageId, setActiveLayerIdByImageId] = useState<
    Record<string, string>
  >({});
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  const [paneWidths, setPaneWidths] = useState<Partial<Record<StudioPaneId, number>>>(
    {}
  );
  /** Remembered AI share (0–1) when both panes were last open together. */
  const dualPaneShareRef = useRef<number | null>(null);

  const visible = useMemo(
    () => STUDIO_PANE_ORDER.filter((id) => open[id]),
    [open]
  );
  const visibleKey = visible.join(",");
  const activeImage = images.find((image) => image.id === activeImageId);
  const activeLayers = activeImageId
    ? (layersByImageId[activeImageId] ?? [])
    : [];
  const activeLayerId = activeImageId
    ? (activeLayerIdByImageId[activeImageId] ?? null)
    : null;

  const initLayersForImage = useCallback((image: StudioImage) => {
    const layers = defaultLayersForImage(image.name);
    setLayersByImageId((prev) => ({ ...prev, [image.id]: layers }));
    setActiveLayerIdByImageId((prev) => ({
      ...prev,
      [image.id]: layers[0]!.id,
    }));
  }, []);

  const updateActiveImageLayers = useCallback(
    (updater: (layers: StudioLayer[]) => StudioLayer[]) => {
      if (!activeImageId) return;
      setLayersByImageId((prev) => ({
        ...prev,
        [activeImageId]: updater(prev[activeImageId] ?? []),
      }));
    },
    [activeImageId]
  );

  useEffect(() => {
    if (!activeImageId || !activeImage) return;
    if ((layersByImageId[activeImageId]?.length ?? 0) > 0) return;
    initLayersForImage(activeImage);
  }, [activeImageId, activeImage, layersByImageId, initLayersForImage]);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const measure = () => setRowWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rememberDualPaneShare = useCallback(
    (widths: Partial<Record<StudioPaneId, number>>) => {
      const budget = paneBudget(rowWidth, 2);
      const ai = widths.ai;
      if (budget <= 0 || ai == null) return;
      dualPaneShareRef.current = ai / budget;
    },
    [rowWidth]
  );

  useEffect(() => {
    if (rowWidth <= 0 || visible.length === 0) return;
    setPaneWidths((prev) => {
      if (visibleKey === DUAL_PANE_VISIBLE_KEY && dualPaneShareRef.current != null) {
        const restored = dualPaneWidthsFromShare(rowWidth, dualPaneShareRef.current);
        return fitPaneWidthsToRow(visible, restored, rowWidth);
      }
      if (visibleKey === DUAL_PANE_VISIBLE_KEY) {
        return equalPaneWidths(visible, rowWidth);
      }
      return fitPaneWidthsToRow(visible, prev, rowWidth);
    });
  }, [visibleKey, rowWidth, visible]);

  const toggle = useCallback((id: StudioPaneId) => {
    setOpen((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!STUDIO_PANE_ORDER.some((pane) => next[pane])) return prev;
      return next;
    });
  }, []);

  const resizeAdjacent = useCallback(
    (leftId: StudioPaneId, rightId: StudioPaneId, delta: number) => {
      setPaneWidths((prev) => {
        const budget = paneBudget(rowWidth, visible.length);
        const leftMin = paneMinPx(leftId);
        const rightMin = paneMinPx(rightId);
        const leftW = prev[leftId] ?? leftMin;
        const rightW = prev[rightId] ?? rightMin;
        const otherSum = visible
          .filter((id) => id !== leftId && id !== rightId)
          .reduce((sum, id) => sum + (prev[id] ?? paneMinPx(id)), 0);

        let d = delta;
        d = Math.min(d, rightW - rightMin);
        d = Math.max(d, leftMin - leftW);
        const maxLeftW = budget - otherSum - rightMin;
        d = Math.min(d, maxLeftW - leftW);

        const next = fitPaneWidthsToRow(
          visible,
          {
            ...prev,
            [leftId]: leftW + d,
            [rightId]: rightW - d,
          },
          rowWidth
        );
        if (visibleKey === DUAL_PANE_VISIBLE_KEY) {
          rememberDualPaneShare(next);
        }
        return next;
      });
    },
    [rowWidth, visible, visibleKey, rememberDualPaneShare]
  );

  const widthFor = (id: StudioPaneId) =>
    paneWidths[id] ?? equalPaneWidths(visible, rowWidth)[id] ?? paneMinPx(id);

  const paneStyle = (id: StudioPaneId): React.CSSProperties => {
    const w = widthFor(id);
    const min = paneMinPx(id);
    return {
      flex: `0 0 ${w}px`,
      width: w,
      minWidth: min,
      overflow: "hidden",
    };
  };

  const paneContent = (id: StudioPaneId) => {
    switch (id) {
      case "ai":
        return <AiPanel />;
      case "image":
        return <ImagePanel image={activeImage} />;
    }
  };

  const rowOverflows =
    rowWidth > 0 &&
    visible.length > 0 &&
    visible.reduce((sum, id) => sum + paneMinPx(id), 0) +
      Math.max(0, visible.length - 1) * SPLIT_HANDLE_PX >
      rowWidth;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 border-b border-[var(--wire-border)] bg-background">
        <div
          className="shrink-0 border-r border-[var(--wire-border)] py-1"
          style={{ width: IMAGE_SIDEBAR_WIDTH_PX }}
        >
          <ImagesToolbarCluster open={imagesOpen} onOpenChange={setImagesOpen} />
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 px-2 py-1">
          {STUDIO_PANE_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              className={cn(
                "rounded px-3 py-0.5 text-xs font-medium transition-colors",
                open[id] ? STUDIO_PANE_ACTIVE_CLASS : STUDIO_PANE_INACTIVE_CLASS
              )}
            >
              {PANE_LABELS[id]}
            </button>
          ))}
          <span className="ml-1 text-[10px] text-muted-foreground">
            Toggle panes · drag dividers
          </span>
          {uploadError ? (
            <span className="ml-2 text-[10px] text-red-600">{uploadError}</span>
          ) : null}
        </div>
        <div
          className="shrink-0 border-l border-[var(--wire-border)] py-1"
          style={{ width: TOOLS_SIDEBAR_WIDTH_PX }}
        >
          <ToolsToolbarCluster open={toolsOpen} onOpenChange={setToolsOpen} />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {imagesOpen ? (
          <div
            className="shrink-0 border-r border-[var(--wire-border)]"
            style={{ width: IMAGE_SIDEBAR_WIDTH_PX }}
          >
            <ImageSidebar
              open
              images={images}
              activeImageId={activeImageId}
              onSelectImage={(id) => {
                setActiveImageId(id);
                setUploadError(null);
                setOpen((prev) => ({ ...prev, image: true }));
              }}
              onCreateImage={(image) => {
                setImages((prev) => [...prev, image]);
                initLayersForImage(image);
                setUploadError(null);
                setOpen((prev) => ({ ...prev, image: true }));
              }}
              onDeleteImage={(id) => {
                setImages((prev) => prev.filter((image) => image.id !== id));
                setActiveImageId((current) => (current === id ? null : current));
                setLayersByImageId((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
                setActiveLayerIdByImageId((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
              }}
              onUploadError={setUploadError}
            />
          </div>
        ) : null}

        <div
          ref={rowRef}
          className={cn(
            "flex h-full min-h-0 min-w-0 flex-1",
            rowOverflows ? "overflow-x-auto overflow-y-hidden" : "overflow-hidden"
          )}
        >
          {visible.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
              Turn on at least one pane above.
            </div>
          ) : (
            visible.map((id, index) => (
              <Fragment key={id}>
                <div
                  className="flex h-full min-h-0 flex-col bg-background"
                  style={paneStyle(id)}
                >
                  <p className="shrink-0 whitespace-nowrap border-b border-[var(--wire-border)] bg-background px-2 py-1 text-xs font-medium text-foreground">
                    {PANE_LABELS[id]}
                  </p>
                  <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                    {paneContent(id)}
                  </div>
                </div>
                {index < visible.length - 1 ? (
                  <BuilderPaneDivider
                    onResize={(delta) =>
                      resizeAdjacent(id, visible[index + 1]!, delta)
                    }
                  />
                ) : null}
              </Fragment>
            ))
          )}
        </div>

        {toolsOpen ? (
          <div
            className="shrink-0 border-l border-[var(--wire-border)]"
            style={{ width: TOOLS_SIDEBAR_WIDTH_PX }}
          >
            <StudioRightPanel
              open
              layers={activeLayers}
              activeLayerId={activeLayerId}
              activeToolId={activeToolId}
              onSelectLayer={(layerId) => {
                if (!activeImageId) return;
                setActiveLayerIdByImageId((prev) => ({
                  ...prev,
                  [activeImageId]: layerId,
                }));
              }}
              onToggleLayerVisible={(layerId) => {
                updateActiveImageLayers((layers) =>
                  layers.map((layer) =>
                    layer.id === layerId
                      ? { ...layer, visible: !layer.visible }
                      : layer
                  )
                );
              }}
              onToggleLayerLocked={(layerId) => {
                updateActiveImageLayers((layers) =>
                  layers.map((layer) =>
                    layer.id === layerId
                      ? { ...layer, locked: !layer.locked }
                      : layer
                  )
                );
              }}
              onLayerOpacityChange={(layerId, opacity) => {
                updateActiveImageLayers((layers) =>
                  layers.map((layer) =>
                    layer.id === layerId
                      ? { ...layer, opacity: Math.max(0, Math.min(100, opacity)) }
                      : layer
                  )
                );
              }}
              onSelectTool={setActiveToolId}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
