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
import { StudioEditToolbar } from "@/components/studio/StudioEditToolbar";
import { StudioRightPanel } from "@/components/studio/StudioRightPanel";
import {
  TOOLS_SIDEBAR_WIDTH_PX,
  ToolsToolbarCluster,
} from "@/components/studio/ToolsToolbarCluster";
import {
  defaultLayersForImage,
  createDrawingLayer,
  createPastedLayer,
  isMovableLayer,
  type StudioLayer,
} from "@/lib/studioLayerModel";
import { isMoveLayerToolId } from "@/lib/studioLayerTools";
import {
  backgroundLayerContent,
  compositeStudioLayers,
  drawingLayerContent,
  nextDrawingLayerName,
  nextPastedLayerName,
  pastedLayerContent,
  layerContentSelectionBounds,
  resampleLayerBitmap,
  type StudioLayerContentById,
} from "@/lib/studioLayerContent";
import { useStudioWorkspacePersistence } from "@/hooks/useStudioWorkspacePersistence";
import {
  DEFAULT_HUE_SATURATION,
  DEFAULT_SHARPEN,
  DEFAULT_VIBRANCE,
  applyAdjustments,
  hasAdjustmentChanges,
  isAdjustmentsToolId,
  normalizeActiveToolId,
  previewAdjustments,
  type HueSaturationValues,
  type SharpenValues,
  type StudioAdjustmentValues,
  type VibranceValues,
} from "@/lib/studioImageAdjustments";
import { loadImageDataFromDataUrl } from "@/lib/studioImagePixels";
import {
  DEFAULT_SELECTION_SETTINGS,
  type SelectionMask,
  type StudioSelectionSettings,
} from "@/lib/studioSelectionModel";
import { detectSubjectMask, createRectMask } from "@/lib/studioSelectionOps";
import {
  buildClipboardFromImage,
  buildClipboardFromLayerContent,
  buildClipboardFromSelection,
  readClipboardImageFromSystem,
  writeClipboardToSystem,
  type StudioClipboardImage,
} from "@/lib/studioClipboard";
import {
  cropImageToSelectionBounds,
  deleteSelectedPixels,
  invertSelectionMask,
} from "@/lib/studioSelectionActions";
import { hasSelection } from "@/lib/studioSelectionModel";
import { isSelectionToolId } from "@/lib/studioSelectionTools";
import {
  DEFAULT_DRAW_SETTINGS,
  defaultDrawSettingsForTool,
  type StudioDrawSettings,
} from "@/lib/studioDrawModel";
import {
  imageDataToDataUrl,
} from "@/lib/studioDrawOps";
import { inpaintSelectionMask } from "@/lib/studioHealOps";
import {
  isCompositeDrawToolId,
  isDrawToolId,
  isLayerDrawToolId,
  isPaintDrawToolId,
} from "@/lib/studioDrawTools";
import type { DrawStrokeTarget } from "@/components/studio/DrawOverlay";
import type { WorldPoint } from "@/lib/studioDrawOps";
import { findTopmostDeletableLayerAtPoint, findTopmostMovableLayerAtPoint } from "@/lib/studioLayerTransform";
import {
  canRedoImageEdit,
  canUndoImageEdit,
  createImageEditHistory,
  imageEditSnapshotsEqual,
  imageToEditSnapshot,
  pushImageEditHistory,
  redoImageEdit,
  undoImageEdit,
  type ImageEditHistory,
  type ImageEditSnapshot,
} from "@/lib/studioEditHistory";
import {
  loadStudioWorkspaceSnapshot,
  type StudioImageViewState,
  type StudioWorkspaceSnapshot,
} from "@/lib/studioPersistence";
import {
  SPLIT_HANDLE_PX,
  STUDIO_CENTER_PANE_MIN_PX,
  clampStudioDualPaneShare,
  studioCenterPaneBudget,
  studioDualPaneWidthsFromShare,
  type StudioCenterPaneId,
} from "@/lib/splitPane";
import {
  STUDIO_PANE_ACTIVE_CLASS,
  STUDIO_PANE_INACTIVE_CLASS,
} from "@/lib/studioUi";
import { cn } from "@/lib/utils";

const STUDIO_PANE_ORDER = ["ai", "image"] as const;
type StudioPaneId = StudioCenterPaneId;

const PANE_LABELS: Record<StudioPaneId, string> = {
  ai: "AI",
  image: "Image",
};

function paneMinPx(id: StudioPaneId): number {
  return STUDIO_CENTER_PANE_MIN_PX[id];
}

function paneBudget(rowWidth: number, visibleCount: number): number {
  return studioCenterPaneBudget(rowWidth, visibleCount);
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
  const { ai, image } = studioDualPaneWidthsFromShare(rowWidth, aiShare);
  return { ai, image };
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
  const [layerContentByImageId, setLayerContentByImageId] = useState<
    Record<string, StudioLayerContentById>
  >({});
  const [activeLayerIdByImageId, setActiveLayerIdByImageId] = useState<
    Record<string, string>
  >({});
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [hueSaturation, setHueSaturation] = useState<HueSaturationValues>(
    DEFAULT_HUE_SATURATION
  );
  const [vibrance, setVibrance] = useState<VibranceValues>(DEFAULT_VIBRANCE);
  const [sharpen, setSharpen] = useState<SharpenValues>(DEFAULT_SHARPEN);
  const [adjustmentPreview, setAdjustmentPreview] = useState<string | null>(
    null
  );
  const [adjustmentBusy, setAdjustmentBusy] = useState(false);
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const [selectionByImageId, setSelectionByImageId] = useState<
    Record<string, SelectionMask>
  >({});
  const [selectionSettings, setSelectionSettings] =
    useState<StudioSelectionSettings>(DEFAULT_SELECTION_SETTINGS);
  const [drawSettings, setDrawSettings] =
    useState<StudioDrawSettings>(DEFAULT_DRAW_SETTINGS);
  const [cloneSourcePoint, setCloneSourcePoint] = useState<WorldPoint | null>(
    null
  );
  const [cloneCompositeDataUrl, setCloneCompositeDataUrl] = useState<
    string | null
  >(null);
  const [generativeFillBusy, setGenerativeFillBusy] = useState(false);
  const [generativeFillError, setGenerativeFillError] = useState<string | null>(
    null
  );
  const [selectionBusy, setSelectionBusy] = useState(false);
  const [selectionActionError, setSelectionActionError] = useState<string | null>(
    null
  );
  const [selectionImageData, setSelectionImageData] = useState<ImageData | null>(
    null
  );
  const [viewByImageId, setViewByImageId] = useState<
    Record<string, StudioImageViewState>
  >({});
  const [historyByImageId, setHistoryByImageId] = useState<
    Record<string, ImageEditHistory>
  >({});
  const [toolsPanelRatio, setToolsPanelRatio] = useState(0.55);
  const [persistenceReady, setPersistenceReady] = useState(false);
  const [rowWidth, setRowWidth] = useState(0);
  const [paneWidths, setPaneWidths] = useState<Partial<Record<StudioPaneId, number>>>(
    {}
  );
  /** Remembered AI share (0–1) when both panes were last open together. */
  const dualPaneShareRef = useRef<number | null>(null);
  const clipboardRef = useRef<StudioClipboardImage | null>(null);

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
  const activeLayer = activeLayers.find((layer) => layer.id === activeLayerId);
  const activeLayerContent =
    activeImageId && activeLayerId
      ? (layerContentByImageId[activeImageId]?.[activeLayerId] ?? null)
      : null;
  const activeLayerMovable = isMovableLayer(activeLayers, activeLayerId);
  const activeLayerContents = activeImageId
    ? (layerContentByImageId[activeImageId] ?? {})
    : {};

  const initLayersForImage = useCallback((image: StudioImage) => {
    const layers = defaultLayersForImage(image.name);
    const background = layers[0]!;
    setLayersByImageId((prev) => ({ ...prev, [image.id]: layers }));
    setLayerContentByImageId((prev) => ({
      ...prev,
      [image.id]: {
        [background.id]: backgroundLayerContent(image),
      },
    }));
    setActiveLayerIdByImageId((prev) => ({
      ...prev,
      [image.id]: background.id,
    }));
  }, []);

  const handleCreateImage = useCallback(
    (image: StudioImage) => {
      setImages((prev) => [...prev, image]);
      initLayersForImage(image);
      setActiveImageId(image.id);
      setUploadError(null);
      setOpen((prev) => ({ ...prev, image: true }));
    },
    [initLayersForImage]
  );

  const handleCreateBlankProject = useCallback(
    (image: StudioImage) => {
      handleCreateImage(image);
      setOpen((prev) => ({ ...prev, ai: true, image: true }));
    },
    [handleCreateImage]
  );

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
    let cancelled = false;
    void loadStudioWorkspaceSnapshot().then((snapshot) => {
      if (cancelled) return;
      if (snapshot) {
        setImages(snapshot.images);
        setActiveImageId(snapshot.activeImageId);
        setLayersByImageId(snapshot.layersByImageId);
        setLayerContentByImageId(snapshot.layerContentByImageId ?? {});
        setActiveLayerIdByImageId(snapshot.activeLayerIdByImageId);
        setActiveToolId(normalizeActiveToolId(snapshot.activeToolId));
        setViewByImageId(snapshot.viewByImageId);
        setImagesOpen(snapshot.chrome.imagesOpen);
        setToolsOpen(snapshot.chrome.toolsOpen);
        setOpen(snapshot.chrome.panesOpen);
        setPaneWidths({});
        setToolsPanelRatio(snapshot.chrome.toolsPanelRatio);
        dualPaneShareRef.current =
          snapshot.chrome.dualPaneShare != null
            ? snapshot.chrome.dualPaneShare
            : null;
      }
      setPersistenceReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const buildSnapshot = useCallback((): StudioWorkspaceSnapshot => {
    return {
      version: 1,
      images,
      activeImageId,
      layersByImageId,
      layerContentByImageId,
      activeLayerIdByImageId,
      activeToolId,
      viewByImageId,
      chrome: {
        imagesOpen,
        toolsOpen,
        panesOpen: open,
        paneWidths,
        dualPaneShare: dualPaneShareRef.current,
        toolsPanelRatio,
      },
    };
  }, [
    images,
    activeImageId,
    layersByImageId,
    layerContentByImageId,
    activeLayerIdByImageId,
    activeToolId,
    viewByImageId,
    imagesOpen,
    toolsOpen,
    open,
    paneWidths,
    toolsPanelRatio,
  ]);

  useStudioWorkspacePersistence(buildSnapshot, persistenceReady, [
    images,
    activeImageId,
    layersByImageId,
    layerContentByImageId,
    activeLayerIdByImageId,
    activeToolId,
    viewByImageId,
    imagesOpen,
    toolsOpen,
    open,
    paneWidths,
    toolsPanelRatio,
  ]);

  const handleViewChange = useCallback(
    (imageId: string, view: StudioImageViewState) => {
      setViewByImageId((prev) => {
        const current = prev[imageId];
        if (
          current &&
          current.zoom === view.zoom &&
          current.scrollLeft === view.scrollLeft &&
          current.scrollTop === view.scrollTop
        ) {
          return prev;
        }
        return { ...prev, [imageId]: view };
      });
    },
    []
  );

  useEffect(() => {
    if (!activeImageId || !activeImage) return;
    if ((layersByImageId[activeImageId]?.length ?? 0) > 0) return;
    initLayersForImage(activeImage);
  }, [activeImageId, activeImage, layersByImageId, initLayersForImage]);

  useEffect(() => {
    if (!activeImageId || !activeImage) return;
    const layers = layersByImageId[activeImageId];
    const contents = layerContentByImageId[activeImageId];
    if (!layers?.length || Object.keys(contents ?? {}).length > 0) return;
    const background = layers[0];
    if (!background) return;
    setLayerContentByImageId((prev) => ({
      ...prev,
      [activeImageId]: {
        [background.id]: backgroundLayerContent(activeImage),
      },
    }));
  }, [
    activeImage,
    activeImageId,
    layerContentByImageId,
    layersByImageId,
  ]);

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
      dualPaneShareRef.current = clampStudioDualPaneShare(rowWidth, ai / budget);
    },
    [rowWidth]
  );

  const resetDualPaneSplit = useCallback(() => {
    dualPaneShareRef.current = 0.5;
    if (rowWidth <= 0 || visibleKey !== DUAL_PANE_VISIBLE_KEY) return;
    setPaneWidths(equalPaneWidths(visible, rowWidth));
  }, [rowWidth, visible, visibleKey]);

  useEffect(() => {
    if (rowWidth <= 0 || visible.length === 0) return;
    setPaneWidths(() => {
      if (visibleKey === DUAL_PANE_VISIBLE_KEY) {
        const share = dualPaneShareRef.current ?? 0.5;
        const clamped = clampStudioDualPaneShare(rowWidth, share);
        dualPaneShareRef.current = clamped;
        return fitPaneWidthsToRow(
          visible,
          dualPaneWidthsFromShare(rowWidth, clamped),
          rowWidth
        );
      }
      return fitPaneWidthsToRow(
        visible,
        equalPaneWidths(visible, rowWidth),
        rowWidth
      );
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
    const min = paneMinPx(id);
    const w = widthFor(id);
    const totalFlex = visible.reduce((sum, paneId) => sum + widthFor(paneId), 0);
    const grow = totalFlex > 0 ? w / totalFlex : 1 / Math.max(1, visible.length);
    return {
      flex: `${grow} 1 ${min}px`,
      minWidth: min,
      overflow: "hidden",
    };
  };

  const flattenLayersToBackground = useCallback(
    (
      imageId: string,
      patch: Pick<StudioImage, "dataUrl" | "width" | "height">
    ) => {
      const layers = layersByImageId[imageId] ?? [];
      const background = layers.find((layer) => layer.kind === "image") ?? layers[0];
      if (!background) return;

      setLayersByImageId((prev) => ({
        ...prev,
        [imageId]: [{ ...background, visible: true }],
      }));
      setLayerContentByImageId((prev) => ({
        ...prev,
        [imageId]: {
          [background.id]: {
            dataUrl: patch.dataUrl,
            width: patch.width,
            height: patch.height,
            offsetX: 0,
            offsetY: 0,
            rotationDeg: 0,
          },
        },
      }));
      setActiveLayerIdByImageId((prev) => ({
        ...prev,
        [imageId]: background.id,
      }));
    },
    [layersByImageId]
  );

  const handleFillBlankProject = useCallback(
    (imageId: string, generated: StudioImage) => {
      setImages((prev) =>
        prev.map((image) =>
          image.id === imageId
            ? {
                ...generated,
                id: imageId,
              }
            : image
        )
      );
      flattenLayersToBackground(imageId, {
        dataUrl: generated.dataUrl,
        width: generated.width,
        height: generated.height,
      });
      setActiveImageId(imageId);
      setUploadError(null);
      setOpen((prev) => ({ ...prev, image: true }));
    },
    [flattenLayersToBackground]
  );

  const applyLayerSnapshot = useCallback(
    (imageId: string, snapshot: ImageEditSnapshot) => {
      if (snapshot.layers) {
        setLayersByImageId((prev) => ({
          ...prev,
          [imageId]: snapshot.layers!.map((layer) => ({ ...layer })),
        }));
      }
      if (snapshot.layerContent) {
        setLayerContentByImageId((prev) => ({
          ...prev,
          [imageId]: Object.fromEntries(
            Object.entries(snapshot.layerContent!).map(([id, content]) => [
              id,
              { ...content },
            ])
          ),
        }));
      }
    },
    []
  );

  const commitImageEdit = useCallback(
    (
      imageId: string,
      patch: Pick<StudioImage, "dataUrl" | "width" | "height">,
      options?: {
        recordHistory?: boolean;
        clearSelection?: boolean;
        flattenLayers?: boolean;
      }
    ) => {
      const recordHistory = options?.recordHistory ?? true;
      const clearSelection = options?.clearSelection ?? true;
      const flattenLayers = options?.flattenLayers ?? true;
      const current = images.find((item) => item.id === imageId);
      if (!current) return;

      const layers = layersByImageId[imageId] ?? [];
      const layerContent = layerContentByImageId[imageId] ?? {};
      const before = imageToEditSnapshot(current, layers, layerContent);
      const after = { ...before, ...patch };
      if (imageEditSnapshotsEqual(before, after)) return;

      if (recordHistory) {
        setHistoryByImageId((historyPrev) => ({
          ...historyPrev,
          [imageId]: pushImageEditHistory(
            historyPrev[imageId] ?? createImageEditHistory(),
            before
          ),
        }));
      }

      setImages((prev) =>
        prev.map((item) =>
          item.id === imageId ? { ...item, ...patch } : item
        )
      );

      if (flattenLayers) {
        flattenLayersToBackground(imageId, patch);
      }

      if (clearSelection) {
        setSelectionByImageId((prev) => {
          const next = { ...prev };
          delete next[imageId];
          return next;
        });
      }
    },
    [flattenLayersToBackground, images, layerContentByImageId, layersByImageId]
  );

  const compositeActiveImageSnapshot = useCallback(async () => {
    if (!activeImage || !activeImageId) return null;
    const layers = layersByImageId[activeImageId] ?? [];
    const contents = layerContentByImageId[activeImageId] ?? {};
    if (layers.length === 0) return null;

    return compositeStudioLayers(
      activeImage.width,
      activeImage.height,
      activeImage.mimeType,
      layers,
      contents
    );
  }, [activeImage, activeImageId, layerContentByImageId, layersByImageId]);

  const handleToggleLayerVisible = useCallback(
    (layerId: string) => {
      if (!activeImageId) return;
      setLayersByImageId((prev) => ({
        ...prev,
        [activeImageId]: (prev[activeImageId] ?? []).map((layer) =>
          layer.id === layerId ? { ...layer, visible: !layer.visible } : layer
        ),
      }));
    },
    [activeImageId]
  );

  const handleLayerOpacityChange = useCallback(
    (layerId: string, opacity: number) => {
      if (!activeImageId) return;
      const clamped = Math.max(0, Math.min(100, opacity));
      setLayersByImageId((prev) => ({
        ...prev,
        [activeImageId]: (prev[activeImageId] ?? []).map((layer) =>
          layer.id === layerId ? { ...layer, opacity: clamped } : layer
        ),
      }));
    },
    [activeImageId]
  );

  const handleRenameLayer = useCallback(
    (layerId: string, name: string) => {
      if (!activeImageId) return;
      const trimmed = name.trim();
      if (!trimmed) return;
      updateActiveImageLayers((layers) =>
        layers.map((layer) =>
          layer.id === layerId ? { ...layer, name: trimmed } : layer
        )
      );
    },
    [activeImageId, updateActiveImageLayers]
  );

  const handleLayerMoveStart = useCallback(() => {
    if (!activeImage || !activeImageId || activeLayer?.locked || !activeLayerId) {
      return;
    }
    const layers = layersByImageId[activeImageId] ?? [];
    const contents = layerContentByImageId[activeImageId] ?? {};
    setHistoryByImageId((historyPrev) => ({
      ...historyPrev,
      [activeImageId]: pushImageEditHistory(
        historyPrev[activeImageId] ?? createImageEditHistory(),
        imageToEditSnapshot(activeImage, layers, contents)
      ),
    }));
    setSelectionByImageId((prev) => {
      if (!prev[activeImageId]) return prev;
      const next = { ...prev };
      delete next[activeImageId];
      return next;
    });
    setSelectionActionError(null);
  }, [
    activeImage,
    activeImageId,
    activeLayer?.locked,
    activeLayerId,
    layerContentByImageId,
    layersByImageId,
  ]);

  const handleLayerTransformEnd = useCallback(
    (transform: {
      offsetX: number;
      offsetY: number;
      width: number;
      height: number;
      rotationDeg: number;
    }) => {
      if (!activeImageId || !activeLayerId || activeLayer?.locked) return;
      const contents = layerContentByImageId[activeImageId] ?? {};
      const content = contents[activeLayerId];
      if (!content) return;

      const next = {
        ...content,
        offsetX: Math.round(transform.offsetX),
        offsetY: Math.round(transform.offsetY),
        width: Math.max(8, Math.round(transform.width)),
        height: Math.max(8, Math.round(transform.height)),
        rotationDeg: Math.round(transform.rotationDeg),
      };

      if (
        content.offsetX === next.offsetX &&
        content.offsetY === next.offsetY &&
        content.width === next.width &&
        content.height === next.height &&
        (content.rotationDeg ?? 0) === next.rotationDeg
      ) {
        return;
      }

      const sizeChanged =
        content.width !== next.width || content.height !== next.height;

      void (async () => {
        let dataUrl = content.dataUrl;
        if (sizeChanged) {
          dataUrl = await resampleLayerBitmap(
            content.dataUrl,
            next.width,
            next.height
          );
        }

        setLayerContentByImageId((prev) => ({
          ...prev,
          [activeImageId]: {
            ...(prev[activeImageId] ?? {}),
            [activeLayerId]: {
              ...next,
              dataUrl,
            },
          },
        }));
      })();
    },
    [activeImageId, activeLayer?.locked, activeLayerId, layerContentByImageId]
  );

  const handleLayerMoveCancel = useCallback(() => {
    // Overlay-only preview; layer stack state is unchanged.
  }, []);

  const activeImageHistory = activeImageId
    ? (historyByImageId[activeImageId] ?? createImageEditHistory())
    : createImageEditHistory();
  const canUndo = Boolean(activeImage && canUndoImageEdit(activeImageHistory));
  const canRedo = Boolean(activeImage && canRedoImageEdit(activeImageHistory));

  const resetTransientEditState = useCallback(() => {
    setAdjustmentPreview(null);
    setAdjustmentError(null);
    setSelectionActionError(null);
    setHueSaturation(DEFAULT_HUE_SATURATION);
    setVibrance(DEFAULT_VIBRANCE);
    setSharpen(DEFAULT_SHARPEN);
  }, []);

  const handleUndo = useCallback(() => {
    if (!activeImage || !activeImageId) return;
    const history = historyByImageId[activeImageId] ?? createImageEditHistory();
    const layers = layersByImageId[activeImageId] ?? [];
    const layerContent = layerContentByImageId[activeImageId] ?? {};
    const current = imageToEditSnapshot(activeImage, layers, layerContent);
    const { history: nextHistory, snapshot } = undoImageEdit(history, current);
    if (!snapshot) return;

    setHistoryByImageId((prev) => ({ ...prev, [activeImageId]: nextHistory }));
    setImages((prev) =>
      prev.map((item) =>
        item.id === activeImageId ? { ...item, ...snapshot } : item
      )
    );
    applyLayerSnapshot(activeImageId, snapshot);
    setSelectionByImageId((prev) => {
      const next = { ...prev };
      delete next[activeImageId];
      return next;
    });
    resetTransientEditState();
  }, [
    activeImage,
    activeImageId,
    applyLayerSnapshot,
    historyByImageId,
    layerContentByImageId,
    layersByImageId,
    resetTransientEditState,
  ]);

  const handleRedo = useCallback(() => {
    if (!activeImage || !activeImageId) return;
    const history = historyByImageId[activeImageId] ?? createImageEditHistory();
    const layers = layersByImageId[activeImageId] ?? [];
    const layerContent = layerContentByImageId[activeImageId] ?? {};
    const current = imageToEditSnapshot(activeImage, layers, layerContent);
    const { history: nextHistory, snapshot } = redoImageEdit(history, current);
    if (!snapshot) return;

    setHistoryByImageId((prev) => ({ ...prev, [activeImageId]: nextHistory }));
    setImages((prev) =>
      prev.map((item) =>
        item.id === activeImageId ? { ...item, ...snapshot } : item
      )
    );
    applyLayerSnapshot(activeImageId, snapshot);
    setSelectionByImageId((prev) => {
      const next = { ...prev };
      delete next[activeImageId];
      return next;
    });
    resetTransientEditState();
  }, [
    activeImage,
    activeImageId,
    applyLayerSnapshot,
    historyByImageId,
    layerContentByImageId,
    layersByImageId,
    resetTransientEditState,
  ]);

  const activeSelectionMask = activeImageId
    ? (selectionByImageId[activeImageId] ?? null)
    : null;
  const selectionToolId = isSelectionToolId(activeToolId) ? activeToolId : null;
  const drawToolId = isDrawToolId(activeToolId) ? activeToolId : null;

  useEffect(() => {
    if (!drawToolId) return;
    setDrawSettings(defaultDrawSettingsForTool(drawToolId));
    setGenerativeFillError(null);
  }, [drawToolId]);

  useEffect(() => {
    setCloneSourcePoint(null);
    setCloneCompositeDataUrl(null);
  }, [activeImageId, drawToolId]);

  useEffect(() => {
    if (drawToolId !== "clone-stamp" || !activeImage || !activeImageId) {
      setCloneCompositeDataUrl(null);
      return;
    }

    let cancelled = false;
    void compositeActiveImageSnapshot().then((snapshot) => {
      if (cancelled) return;
      setCloneCompositeDataUrl(snapshot?.dataUrl ?? null);
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeImage,
    activeImageId,
    drawToolId,
    compositeActiveImageSnapshot,
    layerContentByImageId,
    layersByImageId,
  ]);

  useEffect(() => {
    if (!activeImage?.id || !selectionToolId) {
      setSelectionImageData(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const snapshot = await compositeActiveImageSnapshot();
        if (!snapshot || cancelled) return;
        const data = await loadImageDataFromDataUrl(snapshot.dataUrl);
        if (!cancelled) setSelectionImageData(data);
      } catch {
        if (!cancelled) setSelectionImageData(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    activeImage?.id,
    compositeActiveImageSnapshot,
    layerContentByImageId,
    layersByImageId,
    selectionToolId,
  ]);

  const setActiveSelectionMask = useCallback(
    (mask: SelectionMask | null) => {
      if (!activeImageId) return;
      setSelectionByImageId((prev) => {
        const next = { ...prev };
        if (!mask || mask.length === 0) {
          delete next[activeImageId];
          return next;
        }
        next[activeImageId] = mask;
        return next;
      });
    },
    [activeImageId]
  );

  const handleDeselect = useCallback(() => {
    setActiveSelectionMask(null);
    setSelectionActionError(null);
  }, [setActiveSelectionMask]);

  const handleDrawStrokeStart = useCallback(async (): Promise<DrawStrokeTarget | null> => {
    if (!activeImage || !activeImageId || activeLayer?.locked) return null;
    if (!drawToolId || !isPaintDrawToolId(drawToolId)) return null;

    const layers = layersByImageId[activeImageId] ?? [];
    const contents = { ...(layerContentByImageId[activeImageId] ?? {}) };

    setHistoryByImageId((historyPrev) => ({
      ...historyPrev,
      [activeImageId]: pushImageEditHistory(
        historyPrev[activeImageId] ?? createImageEditHistory(),
        imageToEditSnapshot(activeImage, layers, contents)
      ),
    }));

    if (isCompositeDrawToolId(drawToolId)) {
      const composite = await compositeActiveImageSnapshot();
      if (!composite) return null;
      return {
        mode: "composite",
        dataUrl: composite.dataUrl,
        width: composite.width,
        height: composite.height,
      };
    }

    const activeIsDrawing =
      activeLayer?.kind === "drawing" &&
      activeLayerId &&
      contents[activeLayerId];

    if (activeIsDrawing && activeLayerId && isLayerDrawToolId(drawToolId)) {
      return {
        mode: "layer",
        layerId: activeLayerId,
        content: contents[activeLayerId]!,
      };
    }

    if (drawToolId === "eraser" && drawSettings.eraserPixelMode) {
      const topDrawing = [...layers].reverse().find((layer) => layer.kind === "drawing");
      const topDrawingContent = topDrawing ? contents[topDrawing.id] : null;
      if (topDrawing && topDrawingContent) {
        setActiveLayerIdByImageId((prev) => ({
          ...prev,
          [activeImageId]: topDrawing.id,
        }));
        return {
          mode: "layer",
          layerId: topDrawing.id,
          content: topDrawingContent,
        };
      }
      return null;
    }

    const newLayer = createDrawingLayer(nextDrawingLayerName(layers));
    const newContent = drawingLayerContent(
      activeImage.width,
      activeImage.height
    );
    const nextLayers = [...layers, newLayer];
    const nextContents = {
      ...contents,
      [newLayer.id]: newContent,
    };

    setLayersByImageId((prev) => ({
      ...prev,
      [activeImageId]: nextLayers,
    }));
    setLayerContentByImageId((prev) => ({
      ...prev,
      [activeImageId]: nextContents,
    }));
    setActiveLayerIdByImageId((prev) => ({
      ...prev,
      [activeImageId]: newLayer.id,
    }));
    setActiveSelectionMask(null);
    setSelectionActionError(null);

    return {
      mode: "layer",
      layerId: newLayer.id,
      content: newContent,
    };
  }, [
    activeImage,
    activeImageId,
    activeLayer?.kind,
    activeLayer?.locked,
    activeLayerId,
    compositeActiveImageSnapshot,
    drawToolId,
    drawSettings.eraserPixelMode,
    layerContentByImageId,
    layersByImageId,
    setActiveSelectionMask,
  ]);

  const handleDrawStrokeCommit = useCallback(
    (layerId: string, dataUrl: string) => {
      if (!activeImageId) return;
      setLayerContentByImageId((prev) => {
        const contents = prev[activeImageId] ?? {};
        const current = contents[layerId];
        if (!current) return prev;
        if (current.dataUrl === dataUrl) return prev;
        return {
          ...prev,
          [activeImageId]: {
            ...contents,
            [layerId]: {
              ...current,
              dataUrl,
            },
          },
        };
      });
    },
    [activeImageId]
  );

  const handleCompositeDrawCommit = useCallback(
    (dataUrl: string) => {
      if (!activeImage) return;
      commitImageEdit(
        activeImage.id,
        {
          dataUrl,
          width: activeImage.width,
          height: activeImage.height,
        },
        { clearSelection: true }
      );
      setSelectionActionError(null);
    },
    [activeImage, commitImageEdit]
  );

  const handleGenerativeFill = useCallback(async () => {
    if (
      !activeImage ||
      !activeImageId ||
      !activeSelectionMask ||
      activeLayer?.locked
    ) {
      return;
    }

    setGenerativeFillBusy(true);
    setGenerativeFillError(null);
    try {
      const composite = await compositeActiveImageSnapshot();
      if (!composite) {
        throw new Error("Could not read image");
      }

      const imageData = await loadImageDataFromDataUrl(composite.dataUrl);
      const filled = inpaintSelectionMask(imageData, activeSelectionMask);
      const outputMime =
        activeImage.mimeType === "image/jpeg" || activeImage.mimeType === "image/jpg"
          ? "image/jpeg"
          : activeImage.mimeType === "image/webp"
            ? "image/webp"
            : "image/png";
      const dataUrl = imageDataToDataUrl(filled, outputMime);

      commitImageEdit(
        activeImage.id,
        {
          dataUrl,
          width: activeImage.width,
          height: activeImage.height,
        },
        { clearSelection: true }
      );
      setActiveToolId(null);
    } catch (error) {
      setGenerativeFillError(
        error instanceof Error ? error.message : "Generative fill failed"
      );
    } finally {
      setGenerativeFillBusy(false);
    }
  }, [
    activeImage,
    activeImageId,
    activeLayer?.locked,
    activeSelectionMask,
    commitImageEdit,
    compositeActiveImageSnapshot,
  ]);

  const handleInvertSelection = useCallback(() => {
    if (!activeSelectionMask) return;
    setSelectionActionError(null);
    setActiveSelectionMask(invertSelectionMask(activeSelectionMask));
  }, [activeSelectionMask, setActiveSelectionMask]);

  const runSelectionImageAction = useCallback(
    async (
      action: (
        source: Pick<StudioImage, "dataUrl" | "width" | "height" | "mimeType">
      ) => Promise<{ dataUrl: string; width: number; height: number }>,
      clearSelectionAfter = false
    ) => {
      if (!activeImage || !activeSelectionMask) return;
      setSelectionBusy(true);
      setSelectionActionError(null);
      try {
        const snapshot = await compositeActiveImageSnapshot();
        const source = snapshot
          ? { ...activeImage, ...snapshot }
          : activeImage;
        const result = await action(source);
        commitImageEdit(activeImage.id, result, {
          clearSelection: clearSelectionAfter,
        });
      } catch (error) {
        setSelectionActionError(
          error instanceof Error ? error.message : "Selection action failed"
        );
      } finally {
        setSelectionBusy(false);
      }
    },
    [
      activeImage,
      activeSelectionMask,
      commitImageEdit,
      compositeActiveImageSnapshot,
    ]
  );

  const handleCropToSelection = useCallback(() => {
    if (!activeImage || !activeSelectionMask) return;
    void runSelectionImageAction(
      (source) =>
        cropImageToSelectionBounds(
          source.dataUrl,
          activeSelectionMask,
          source.width,
          source.height,
          source.mimeType
        ),
      true
    );
  }, [activeImage, activeSelectionMask, runSelectionImageAction]);

  const handleDeleteSelection = useCallback(() => {
    if (!activeImage || !activeSelectionMask) return;
    void runSelectionImageAction(
      (source) =>
        deleteSelectedPixels(
          source.dataUrl,
          activeSelectionMask,
          source.width,
          source.height,
          source.mimeType
        ),
      false
    );
  }, [activeImage, activeSelectionMask, runSelectionImageAction]);

  const handleDeleteLayerById = useCallback(
    (layerId: string) => {
      if (!activeImage || !activeImageId || activeLayer?.locked) return;
      if (!isMovableLayer(activeLayers, layerId)) return;

      const layers = layersByImageId[activeImageId] ?? [];
      const contents = layerContentByImageId[activeImageId] ?? {};

      setHistoryByImageId((historyPrev) => ({
        ...historyPrev,
        [activeImageId]: pushImageEditHistory(
          historyPrev[activeImageId] ?? createImageEditHistory(),
          imageToEditSnapshot(activeImage, layers, contents)
        ),
      }));

      const nextLayers = layers.filter((layer) => layer.id !== layerId);
      const nextContents = { ...contents };
      delete nextContents[layerId];

      setLayersByImageId((prev) => ({
        ...prev,
        [activeImageId]: nextLayers,
      }));
      setLayerContentByImageId((prev) => ({
        ...prev,
        [activeImageId]: nextContents,
      }));
      setActiveLayerIdByImageId((prev) => ({
        ...prev,
        [activeImageId]:
          prev[activeImageId] === layerId
            ? (nextLayers[0]?.id ?? null)
            : prev[activeImageId],
      }));
      setActiveSelectionMask(null);
      setSelectionActionError(null);
      if (isMoveLayerToolId(activeToolId)) {
        setActiveToolId(null);
      }
    },
    [
      activeImage,
      activeImageId,
      activeLayer?.locked,
      activeLayers,
      activeToolId,
      layerContentByImageId,
      layersByImageId,
      setActiveSelectionMask,
    ]
  );

  const handleDeletePastedLayer = useCallback(() => {
    if (!activeLayerId) return;
    handleDeleteLayerById(activeLayerId);
  }, [activeLayerId, handleDeleteLayerById]);

  const handleEraseLayerAtPoint = useCallback(
    (worldX: number, worldY: number) => {
      if (!activeImageId || activeLayer?.locked) return;
      const layers = layersByImageId[activeImageId] ?? [];
      const contents = layerContentByImageId[activeImageId] ?? {};
      const layerId = findTopmostDeletableLayerAtPoint(
        layers,
        contents,
        worldX,
        worldY
      );
      if (!layerId) return;
      handleDeleteLayerById(layerId);
    },
    [
      activeImageId,
      activeLayer?.locked,
      handleDeleteLayerById,
      layerContentByImageId,
      layersByImageId,
    ]
  );

  const handleDeleteActiveTarget = useCallback(() => {
    if (isMovableLayer(activeLayers, activeLayerId)) {
      handleDeletePastedLayer();
      return;
    }
    handleDeleteSelection();
  }, [
    activeLayerId,
    activeLayers,
    handleDeletePastedLayer,
    handleDeleteSelection,
  ]);

  const handleCopy = useCallback(async () => {
    if (!activeImage || activeLayer?.locked) return;
    setSelectionBusy(true);
    setSelectionActionError(null);
    try {
      const snapshot = await compositeActiveImageSnapshot();
      const source = snapshot ? { ...activeImage, ...snapshot } : activeImage;
      const clipboard =
        activeSelectionMask && hasSelection(activeSelectionMask)
          ? await buildClipboardFromSelection(
              source.dataUrl,
              activeSelectionMask,
              source.width,
              source.height
            )
          : isMovableLayer(activeLayers, activeLayerId) && activeLayerContent
            ? buildClipboardFromLayerContent(activeLayerContent)
            : buildClipboardFromImage(source);
      clipboardRef.current = clipboard;
      await writeClipboardToSystem(clipboard);
    } catch (error) {
      setSelectionActionError(
        error instanceof Error ? error.message : "Copy failed"
      );
    } finally {
      setSelectionBusy(false);
    }
  }, [
    activeImage,
    activeLayer?.locked,
    activeLayerContent,
    activeLayerId,
    activeLayers,
    activeSelectionMask,
    compositeActiveImageSnapshot,
  ]);

  const handlePaste = useCallback(async () => {
    if (!activeImage || !activeImageId || activeLayer?.locked) return;
    setSelectionBusy(true);
    setSelectionActionError(null);
    try {
      let clipboard = clipboardRef.current;
      if (!clipboard) {
        clipboard = await readClipboardImageFromSystem();
      }
      if (!clipboard) {
        throw new Error("Nothing to paste");
      }

      const layers = layersByImageId[activeImageId] ?? [];
      const contents = layerContentByImageId[activeImageId] ?? {};
      const newLayer = createPastedLayer(nextPastedLayerName(layers));
      const pastedContent = pastedLayerContent(clipboard);

      setHistoryByImageId((historyPrev) => ({
        ...historyPrev,
        [activeImageId]: pushImageEditHistory(
          historyPrev[activeImageId] ?? createImageEditHistory(),
          imageToEditSnapshot(activeImage, layers, contents)
        ),
      }));

      const nextLayers = [...layers, newLayer];
      const nextContents = {
        ...contents,
        [newLayer.id]: pastedContent,
      };

      setLayersByImageId((prev) => ({
        ...prev,
        [activeImageId]: nextLayers,
      }));
      setLayerContentByImageId((prev) => ({
        ...prev,
        [activeImageId]: nextContents,
      }));

      setActiveSelectionMask(null);
      clipboardRef.current = clipboard;
    } catch (error) {
      setSelectionActionError(
        error instanceof Error ? error.message : "Paste failed"
      );
    } finally {
      setSelectionBusy(false);
    }
  }, [
    activeImage,
    activeImageId,
    activeLayer?.locked,
    layerContentByImageId,
    layersByImageId,
    setActiveSelectionMask,
  ]);

  const handlePickLayerAtPoint = useCallback(
    (worldX: number, worldY: number) => {
      if (!activeImage || !activeImageId || activeLayer?.locked) return;

      const layers = layersByImageId[activeImageId] ?? [];
      const contents = layerContentByImageId[activeImageId] ?? {};
      const layerId = findTopmostMovableLayerAtPoint(
        layers,
        contents,
        worldX,
        worldY
      );
      if (!layerId) return;

      const content = contents[layerId];
      if (!content) return;

      setActiveLayerIdByImageId((prev) => ({
        ...prev,
        [activeImageId]: layerId,
      }));
      setActiveToolId("move-layer");
      setActiveSelectionMask(
        createRectMask(
          activeImage.width,
          activeImage.height,
          layerContentSelectionBounds(
            activeImage.width,
            activeImage.height,
            content
          )
        )
      );
      setSelectionActionError(null);
    },
    [
      activeImage,
      activeImageId,
      activeLayer?.locked,
      layerContentByImageId,
      layersByImageId,
      setActiveSelectionMask,
    ]
  );

  useEffect(() => {
    if (!persistenceReady || !activeImage) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest(
          "input, textarea, select, [contenteditable='true'], [role='textbox']"
        )
      ) {
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (event.key === "y" || event.key === "Y") {
        event.preventDefault();
        handleRedo();
      } else if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        void handleCopy();
      } else if (event.key === "v" || event.key === "V") {
        event.preventDefault();
        void handlePaste();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeImage,
    handleCopy,
    handlePaste,
    handleRedo,
    handleUndo,
    persistenceReady,
  ]);

  const handleSelectSubject = useCallback(async () => {
    if (!selectionImageData) return;
    setSelectionBusy(true);
    try {
      const mask = detectSubjectMask(selectionImageData);
      setActiveSelectionMask(mask);
    } finally {
      setSelectionBusy(false);
    }
  }, [selectionImageData, setActiveSelectionMask]);

  const adjustmentToolId = isAdjustmentsToolId(activeToolId) ? activeToolId : null;

  const adjustmentValues = useMemo<StudioAdjustmentValues>(
    () => ({ hueSaturation, vibrance, sharpen }),
    [hueSaturation, vibrance, sharpen]
  );

  const hasActiveAdjustmentChanges = useMemo(
    () => hasAdjustmentChanges(adjustmentValues),
    [adjustmentValues]
  );

  useEffect(() => {
    setHueSaturation(DEFAULT_HUE_SATURATION);
    setVibrance(DEFAULT_VIBRANCE);
    setSharpen(DEFAULT_SHARPEN);
    setAdjustmentPreview(null);
    setAdjustmentError(null);
    setAdjustmentBusy(false);
  }, [activeToolId, activeImageId]);

  useEffect(() => {
    if (!activeImage?.dataUrl || !adjustmentToolId) {
      setAdjustmentPreview(null);
      setAdjustmentBusy(false);
      return;
    }

    if (!hasAdjustmentChanges(adjustmentValues)) {
      setAdjustmentPreview(null);
      setAdjustmentBusy(false);
      return;
    }

    let cancelled = false;
    setAdjustmentBusy(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const preview = await previewAdjustments(
            activeImage.dataUrl,
            adjustmentValues,
            activeImage.mimeType
          );
          if (!cancelled) {
            setAdjustmentPreview(preview);
            setAdjustmentError(null);
          }
        } catch (error) {
          if (!cancelled) {
            setAdjustmentError(
              error instanceof Error ? error.message : "Preview failed"
            );
          }
        } finally {
          if (!cancelled) {
            setAdjustmentBusy(false);
          }
        }
      })();
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeImage, adjustmentToolId, adjustmentValues]);

  const handleCancelAdjustment = useCallback(() => {
    setHueSaturation(DEFAULT_HUE_SATURATION);
    setVibrance(DEFAULT_VIBRANCE);
    setSharpen(DEFAULT_SHARPEN);
    setAdjustmentPreview(null);
    setAdjustmentError(null);
  }, []);

  const handleApplyAdjustment = useCallback(async () => {
    if (!activeImage || !adjustmentToolId) return;
    if (!hasAdjustmentChanges(adjustmentValues)) return;

    setAdjustmentBusy(true);
    setAdjustmentError(null);
    try {
      const result = await applyAdjustments(
        activeImage.dataUrl,
        adjustmentValues,
        activeImage.mimeType
      );

      commitImageEdit(activeImage.id, result);
      setHueSaturation(DEFAULT_HUE_SATURATION);
      setVibrance(DEFAULT_VIBRANCE);
      setSharpen(DEFAULT_SHARPEN);
      setAdjustmentPreview(null);
      setActiveToolId(null);
    } catch (error) {
      setAdjustmentError(
        error instanceof Error ? error.message : "Apply failed"
      );
    } finally {
      setAdjustmentBusy(false);
    }
  }, [
    activeImage,
    adjustmentToolId,
    adjustmentValues,
    commitImageEdit,
  ]);

  const paneContent = (id: StudioPaneId) => {
    switch (id) {
      case "ai":
        return (
          <AiPanel
            images={images}
            activeImage={activeImage ?? null}
            onImageGenerated={handleCreateImage}
            onFillBlankProject={handleFillBlankProject}
            onError={setUploadError}
          />
        );
      case "image":
        return (
          <ImagePanel
            image={activeImage}
            activeToolId={activeToolId}
            layerLocked={activeLayer?.locked ?? false}
            activeLayerMovable={activeLayerMovable}
            activeLayerContent={activeLayerContent}
            activeLayerId={activeLayerId}
            layers={activeLayers}
            layerContents={activeLayerContents}
            savedView={
              activeImage ? (viewByImageId[activeImage.id] ?? null) : null
            }
            previewDataUrl={adjustmentPreview}
            adjustmentBusy={adjustmentBusy}
            adjustmentError={adjustmentError}
            hasAdjustmentChanges={hasActiveAdjustmentChanges}
            selectionMask={activeSelectionMask}
            selectionImageData={selectionImageData}
            selectionSettings={selectionSettings}
            drawSettings={drawSettings}
            cloneSourcePoint={cloneSourcePoint}
            cloneCompositeDataUrl={cloneCompositeDataUrl}
            generativeFillBusy={generativeFillBusy}
            generativeFillError={generativeFillError}
            selectionBusy={selectionBusy}
            selectionActionError={selectionActionError}
            onSelectionMaskChange={setActiveSelectionMask}
            onDrawStrokeStart={handleDrawStrokeStart}
            onDrawStrokeCommit={handleDrawStrokeCommit}
            onCompositeDrawCommit={handleCompositeDrawCommit}
            onCloneSourceSet={setCloneSourcePoint}
            onEraseLayerAtPoint={handleEraseLayerAtPoint}
            onGenerativeFill={() => void handleGenerativeFill()}
            onDeselect={handleDeselect}
            onSelectSubject={() => void handleSelectSubject()}
            onCropToSelection={handleCropToSelection}
            onDeleteSelection={handleDeleteActiveTarget}
            onInvertSelection={handleInvertSelection}
            onCopySelection={() => void handleCopy()}
            onPaste={() => void handlePaste()}
            onPickLayerAtPoint={handlePickLayerAtPoint}
            onLayerMoveStart={handleLayerMoveStart}
            onLayerTransformEnd={handleLayerTransformEnd}
            onLayerMoveCancel={handleLayerMoveCancel}
            onUpdateImage={commitImageEdit}
            onClearTool={() => setActiveToolId(null)}
            onViewChange={handleViewChange}
            onApplyAdjustment={() => void handleApplyAdjustment()}
            onCancelAdjustment={handleCancelAdjustment}
          />
        );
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
      {!persistenceReady ? (
        <div className="flex min-h-0 flex-1 items-center justify-center text-xs text-muted-foreground">
          Loading studio…
        </div>
      ) : (
        <>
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
          <StudioEditToolbar
            canUndo={canUndo}
            canRedo={canRedo}
            canCopy={Boolean(activeImage && !activeLayer?.locked)}
            canPaste={Boolean(activeImage && !activeLayer?.locked)}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onCopy={() => void handleCopy()}
            onPaste={() => void handlePaste()}
            className="ml-1"
          />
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
              onCreateImage={handleCreateImage}
              onCreateBlankProject={handleCreateBlankProject}
              onSelectImage={(id) => {
                setActiveImageId(id);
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
                setLayerContentByImageId((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
                setActiveLayerIdByImageId((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
                setViewByImageId((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
                setSelectionByImageId((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
                setHistoryByImageId((prev) => {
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
                    onReset={
                      visibleKey === DUAL_PANE_VISIBLE_KEY &&
                      id === "ai" &&
                      visible[index + 1] === "image"
                        ? resetDualPaneSplit
                        : undefined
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
              layerContents={activeLayerContents}
              activeLayerId={activeLayerId}
              activeToolId={activeToolId}
              adjustmentToolId={adjustmentToolId}
              selectionToolId={selectionToolId}
              drawToolId={drawToolId}
              drawSettings={drawSettings}
              hueSaturation={hueSaturation}
              vibrance={vibrance}
              sharpen={sharpen}
              selectionSettings={selectionSettings}
              selectionMask={activeSelectionMask}
              layerLocked={activeLayer?.locked ?? false}
              selectionBusy={selectionBusy}
              selectionActionError={selectionActionError}
              toolsPanelRatio={toolsPanelRatio}
              onToolsPanelRatioChange={setToolsPanelRatio}
              onSelectLayer={(layerId) => {
                if (!activeImageId) return;
                setActiveLayerIdByImageId((prev) => ({
                  ...prev,
                  [activeImageId]: layerId,
                }));
              }}
              onToggleLayerVisible={handleToggleLayerVisible}
              onToggleLayerLocked={(layerId) => {
                updateActiveImageLayers((layers) =>
                  layers.map((layer) =>
                    layer.id === layerId
                      ? { ...layer, locked: !layer.locked }
                      : layer
                  )
                );
              }}
              onLayerOpacityChange={handleLayerOpacityChange}
              onRenameLayer={handleRenameLayer}
              onSelectTool={setActiveToolId}
              onHueSaturationChange={setHueSaturation}
              onVibranceChange={setVibrance}
              onSharpenChange={setSharpen}
              onSelectionSettingsChange={setSelectionSettings}
              onDrawSettingsChange={setDrawSettings}
              onDeselect={handleDeselect}
              onSelectSubject={() => void handleSelectSubject()}
              onCropToSelection={handleCropToSelection}
              onDeleteSelection={handleDeleteActiveTarget}
              onDeletePastedLayer={handleDeletePastedLayer}
              onInvertSelection={handleInvertSelection}
              onCopySelection={() => void handleCopy()}
              onPaste={() => void handlePaste()}
            />
          </div>
        ) : null}
      </div>
        </>
      )}
    </div>
  );
}
