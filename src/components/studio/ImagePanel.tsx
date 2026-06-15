"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DrawOverlay, type DrawStrokeTarget } from "@/components/studio/DrawOverlay";
import { EraserLayerOverlay } from "@/components/studio/EraserLayerOverlay";
import {
  CropOverlay,
  normalizeCropRectForApply,
} from "@/components/studio/CropOverlay";
import { SelectionOverlay } from "@/components/studio/SelectionOverlay";
import { LayerTransformOverlay } from "@/components/studio/LayerTransformOverlay";
import { StudioLayerStackView } from "@/components/studio/StudioLayerStackView";
import { StudioPixelCompositeView } from "@/components/studio/StudioPixelCompositeView";
import type { StudioImage } from "@/components/studio/ImageSidebar";
import { StudioImageStatusBar } from "@/components/studio/StudioImageStatusBar";
import { StudioPixelImageView } from "@/components/studio/StudioPixelImageView";
import { WireButton } from "@/components/ui/wire-button";
import { useDevicePixelRatio } from "@/hooks/useDevicePixelRatio";
import { useStudioImageZoom } from "@/hooks/useStudioImageZoom";
import {
  applyStudioCrop,
  defaultStudioCropRect,
  displayPointToWorld,
  type StudioCropRect,
} from "@/lib/studioCrop";
import {
  getStudioDisplaySize,
  getStudioImageViewportLayout,
  scrollImageToWorldCenter,
  STUDIO_IMAGE_VIEW_MARGIN_PX,
  STUDIO_IMAGE_ZOOM_DEFAULT,
} from "@/lib/studioImageViewport";
import type { StudioImageViewState } from "@/lib/studioPersistence";
import { isAdjustmentsToolId } from "@/lib/studioImageAdjustments";
import type { StudioLayerContent, StudioLayerContentById } from "@/lib/studioLayerContent";
import { isMoveLayerToolId } from "@/lib/studioLayerTools";
import type { StudioLayer } from "@/lib/studioLayerModel";
import {
  hasSelection,
  maskPixelCount,
  type SelectionMask,
  type StudioSelectionSettings,
} from "@/lib/studioSelectionModel";
import type { StudioDrawSettings } from "@/lib/studioDrawModel";
import {
  drawToolLabel,
  isPaintDrawToolId,
  type StudioDrawToolId,
} from "@/lib/studioDrawTools";
import type { WorldPoint } from "@/lib/studioDrawOps";
import {
  isSelectionToolId,
  selectionToolLabel,
  type StudioSelectionToolId,
} from "@/lib/studioSelectionTools";

export function ImagePanel({
  image,
  activeToolId,
  layerLocked = false,
  activeLayerMovable = false,
  activeLayerContent = null,
  activeLayerId = null,
  layers = [],
  layerContents = {},
  savedView,
  previewDataUrl,
  adjustmentBusy = false,
  adjustmentError,
  hasAdjustmentChanges = false,
  selectionMask,
  selectionImageData,
  selectionSettings,
  drawSettings,
  cloneSourcePoint = null,
  cloneCompositeDataUrl = null,
  generativeFillBusy = false,
  generativeFillError = null,
  selectionBusy = false,
  selectionActionError,
  onSelectionMaskChange,
  onSelectionDraggingChange,
  onDrawStrokeStart,
  onDrawStrokeCommit,
  onCompositeDrawCommit,
  onCloneSourceSet,
  onEraseLayerAtPoint,
  onGenerativeFill,
  onDeselect,
  onSelectSubject,
  onCropToSelection,
  onDeleteSelection,
  onInvertSelection,
  onCopySelection,
  onPaste,
  onPickLayerAtPoint,
  onLayerMoveStart,
  onLayerTransformEnd,
  onLayerMoveCancel,
  onUpdateImage,
  onClearTool,
  onViewChange,
  onApplyAdjustment,
  onCancelAdjustment,
}: {
  image?: StudioImage;
  activeToolId?: string | null;
  layerLocked?: boolean;
  activeLayerMovable?: boolean;
  activeLayerContent?: StudioLayerContent | null;
  activeLayerId?: string | null;
  layers?: StudioLayer[];
  layerContents?: StudioLayerContentById;
  savedView?: StudioImageViewState | null;
  previewDataUrl?: string | null;
  adjustmentBusy?: boolean;
  adjustmentError?: string | null;
  hasAdjustmentChanges?: boolean;
  selectionMask?: SelectionMask | null;
  selectionImageData?: ImageData | null;
  selectionSettings?: StudioSelectionSettings;
  drawSettings?: StudioDrawSettings;
  cloneSourcePoint?: WorldPoint | null;
  cloneCompositeDataUrl?: string | null;
  generativeFillBusy?: boolean;
  generativeFillError?: string | null;
  selectionBusy?: boolean;
  selectionActionError?: string | null;
  onSelectionMaskChange?: (mask: SelectionMask) => void;
  onSelectionDraggingChange?: (dragging: boolean) => void;
  onDrawStrokeStart?: () => DrawStrokeTarget | null | Promise<DrawStrokeTarget | null>;
  onDrawStrokeCommit?: (layerId: string, dataUrl: string) => void;
  onCompositeDrawCommit?: (dataUrl: string) => void;
  onCloneSourceSet?: (point: WorldPoint) => void;
  onEraseLayerAtPoint?: (worldX: number, worldY: number) => void;
  onGenerativeFill?: () => void;
  onDeselect?: () => void;
  onSelectSubject?: () => void;
  onCropToSelection?: () => void;
  onDeleteSelection?: () => void;
  onInvertSelection?: () => void;
  onCopySelection?: () => void;
  onPaste?: () => void;
  onPickLayerAtPoint?: (worldX: number, worldY: number) => void;
  onLayerMoveStart?: () => void;
  onLayerTransformEnd?: (transform: {
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    rotationDeg: number;
  }) => void;
  onLayerMoveCancel?: () => void;
  onUpdateImage?: (
    imageId: string,
    patch: Pick<StudioImage, "dataUrl" | "width" | "height">
  ) => void;
  onClearTool?: () => void;
  onViewChange?: (imageId: string, view: StudioImageViewState) => void;
  onApplyAdjustment?: () => void;
  onCancelAdjustment?: () => void;
}) {
  const wheelRootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasSurfaceRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [loadedSize, setLoadedSize] = useState({ width: 0, height: 0 });
  const [cropRect, setCropRect] = useState<StudioCropRect | null>(null);
  const [cropBusy, setCropBusy] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);
  const [selectionDragging, setSelectionDragging] = useState(false);
  const [drawDragging, setDrawDragging] = useState(false);
  const [layerMoveDragging, setLayerMoveDragging] = useState(false);
  const shouldCenterOnLoadRef = useRef(true);
  const initialViewRef = useRef<StudioImageViewState | null>(null);
  const hasRestoredScrollRef = useRef(false);
  const lastReportedViewRef = useRef<StudioImageViewState | null>(null);
  const zoomRef = useRef(STUDIO_IMAGE_ZOOM_DEFAULT);
  const devicePixelRatio = useDevicePixelRatio();

  const cropMode = activeToolId === "crop" && Boolean(image?.dataUrl) && !layerLocked;
  const adjustmentsActive = isAdjustmentsToolId(activeToolId ?? null);
  const adjustmentMode =
    Boolean(adjustmentsActive && image?.dataUrl) && !layerLocked;
  const selectionToolId = isSelectionToolId(activeToolId ?? null)
    ? (activeToolId as StudioSelectionToolId)
    : null;
  const selectionMode =
    Boolean(selectionToolId && image?.dataUrl && selectionImageData) &&
    !layerLocked;
  const displayDataUrl = previewDataUrl ?? image?.dataUrl;
  const useLayerStackDisplay =
    !previewDataUrl && layers.length > 0 && Object.keys(layerContents).length > 0;
  const moveLayerMode =
    isMoveLayerToolId(activeToolId ?? null) &&
    activeLayerMovable &&
    Boolean(activeLayerContent) &&
    !layerLocked;
  const drawToolId =
    activeToolId === "brush" ||
    activeToolId === "eraser" ||
    activeToolId === "clone-stamp" ||
    activeToolId === "spot-heal" ||
    activeToolId === "remove" ||
    activeToolId === "generative-fill"
      ? (activeToolId as StudioDrawToolId)
      : null;
  const eraserPixelMode =
    drawToolId === "eraser" && Boolean(drawSettings?.eraserPixelMode);
  const eraserLayerMode =
    drawToolId === "eraser" &&
    !eraserPixelMode &&
    Boolean(image?.dataUrl) &&
    !layerLocked &&
    useLayerStackDisplay;
  const drawPaintMode =
    isPaintDrawToolId(drawToolId) &&
    !(drawToolId === "eraser" && !eraserPixelMode) &&
    Boolean(image?.dataUrl) &&
    !layerLocked &&
    useLayerStackDisplay;
  const generativeFillMode =
    drawToolId === "generative-fill" &&
    Boolean(image?.dataUrl) &&
    !layerLocked &&
    useLayerStackDisplay;
  const generativeFillReady =
    generativeFillMode && hasSelection(selectionMask);
  const hiddenLayerId =
    moveLayerMode && activeLayerId ? activeLayerId : null;

  const worldSize = useMemo(() => {
    const width = loadedSize.width || image?.width || 0;
    const height = loadedSize.height || image?.height || 0;
    return { width, height };
  }, [loadedSize.width, loadedSize.height, image?.width, image?.height]);

  const { zoom, setZoom, setZoomAnchored } = useStudioImageZoom(
    viewportRef,
    viewportSize,
    worldSize,
    {
      wheelRootRef,
      mountKey: image?.id ?? null,
      devicePixelRatio,
      interactionEnabled:
        !cropMode && !selectionDragging && !layerMoveDragging && !drawDragging,
      initialZoom: savedView?.zoom,
    }
  );

  zoomRef.current = zoom;

  const displaySize = useMemo(
    () =>
      getStudioDisplaySize(
        worldSize.width,
        worldSize.height,
        zoom,
        devicePixelRatio
      ),
    [worldSize.width, worldSize.height, zoom, devicePixelRatio]
  );

  const viewportLayout = useMemo(
    () =>
      getStudioImageViewportLayout(
        worldSize.width,
        worldSize.height,
        displaySize.renderScale,
        viewportSize.width,
        viewportSize.height
      ),
    [
      worldSize.width,
      worldSize.height,
      displaySize.renderScale,
      viewportSize.width,
      viewportSize.height,
    ]
  );

  const handleCanvasDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (
        layerLocked ||
        cropMode ||
        adjustmentMode ||
        selectionDragging ||
        drawDragging ||
        layerMoveDragging ||
        !useLayerStackDisplay
      ) {
        return;
      }

      const surface = canvasSurfaceRef.current;
      if (!surface) return;

      const rect = surface.getBoundingClientRect();
      const world = displayPointToWorld(
        event.clientX - rect.left,
        event.clientY - rect.top,
        displaySize.renderScale
      );
      onPickLayerAtPoint?.(world.x, world.y);
    },
    [
      adjustmentMode,
      cropMode,
      displaySize.renderScale,
      layerLocked,
      layerMoveDragging,
      onPickLayerAtPoint,
      selectionDragging,
      useLayerStackDisplay,
    ]
  );

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const update = () => {
      setViewportSize({ width: vp.clientWidth, height: vp.clientHeight });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(vp);
    return () => observer.disconnect();
  }, [image?.id]);

  useEffect(() => {
    setLoadedSize({ width: 0, height: 0 });
    setCropRect(null);
    setCropError(null);
    initialViewRef.current = savedView ?? null;
    hasRestoredScrollRef.current = false;
    lastReportedViewRef.current = savedView ?? null;
    if (savedView) {
      shouldCenterOnLoadRef.current = false;
      setZoom(savedView.zoom);
    } else {
      shouldCenterOnLoadRef.current = true;
      setZoom(STUDIO_IMAGE_ZOOM_DEFAULT);
    }
    // Only reset view when the active image changes — not when savedView updates from reporting.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- savedView read at image switch only
  }, [image?.id, setZoom]);

  const reportView = useCallback(() => {
    if (!image?.id || !onViewChange) return;
    const vp = viewportRef.current;
    if (!vp) return;
    const view: StudioImageViewState = {
      zoom: zoomRef.current,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    };
    const last = lastReportedViewRef.current;
    if (
      last &&
      last.zoom === view.zoom &&
      last.scrollLeft === view.scrollLeft &&
      last.scrollTop === view.scrollTop
    ) {
      return;
    }
    lastReportedViewRef.current = view;
    onViewChange(image.id, view);
  }, [image?.id, onViewChange]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(reportView);
    };
    vp.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      vp.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [image?.id, reportView]);

  useEffect(() => {
    const initial = initialViewRef.current;
    if (
      !initial ||
      hasRestoredScrollRef.current ||
      !viewportRef.current ||
      viewportSize.width === 0 ||
      worldSize.width === 0
    ) {
      return;
    }
    requestAnimationFrame(() => {
      const vp = viewportRef.current;
      if (!vp) return;
      if (
        Math.abs(vp.scrollLeft - initial.scrollLeft) > 0.5 ||
        Math.abs(vp.scrollTop - initial.scrollTop) > 0.5
      ) {
        vp.scrollLeft = initial.scrollLeft;
        vp.scrollTop = initial.scrollTop;
      }
      hasRestoredScrollRef.current = true;
    });
  }, [
    image?.id,
    viewportSize.width,
    viewportSize.height,
    worldSize.width,
    worldSize.height,
    reportView,
  ]);

  useEffect(() => {
    if (!cropMode) {
      setCropRect(null);
      setCropError(null);
      return;
    }
    if (worldSize.width > 0 && worldSize.height > 0) {
      setCropRect(defaultStudioCropRect(worldSize.width, worldSize.height));
    }
  }, [cropMode, worldSize.width, worldSize.height]);

  const handleNaturalSize = useCallback((width: number, height: number) => {
    setLoadedSize((prev) =>
      prev.width === width && prev.height === height
        ? prev
        : { width, height }
    );
  }, []);

  const centerViewportAt = useCallback(
    (logicalZoom: number) => {
      const vp = viewportRef.current;
      if (!vp || viewportSize.width === 0 || worldSize.width === 0) return;
      const { renderScale } = getStudioDisplaySize(
        worldSize.width,
        worldSize.height,
        logicalZoom,
        devicePixelRatio
      );
      scrollImageToWorldCenter(
        vp,
        worldSize.width,
        worldSize.height,
        renderScale
      );
    },
    [
      devicePixelRatio,
      viewportSize.width,
      worldSize.width,
      worldSize.height,
    ]
  );

  useEffect(() => {
    if (
      !image?.id ||
      !shouldCenterOnLoadRef.current ||
      viewportSize.width === 0 ||
      worldSize.width === 0
    ) {
      return;
    }
    requestAnimationFrame(() => {
      centerViewportAt(STUDIO_IMAGE_ZOOM_DEFAULT);
      shouldCenterOnLoadRef.current = false;
    });
  }, [
    image?.id,
    viewportSize.width,
    viewportSize.height,
    worldSize.width,
    worldSize.height,
    centerViewportAt,
  ]);

  useEffect(() => {
    if (!image?.id || viewportSize.width === 0 || worldSize.width === 0) {
      return;
    }
    requestAnimationFrame(() => centerViewportAt(zoomRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when display density changes
  }, [devicePixelRatio]);

  const cancelCrop = useCallback(() => {
    setCropRect(null);
    setCropError(null);
    onClearTool?.();
  }, [onClearTool]);

  const applyCrop = useCallback(async () => {
    if (!image || !cropRect || !onUpdateImage) return;
    setCropBusy(true);
    setCropError(null);
    try {
      const normalized = normalizeCropRectForApply(
        cropRect,
        worldSize.width,
        worldSize.height
      );
      const result = await applyStudioCrop(
        image.dataUrl,
        normalized,
        image.mimeType
      );
      onUpdateImage(image.id, {
        dataUrl: result.dataUrl,
        width: result.width,
        height: result.height,
      });
      shouldCenterOnLoadRef.current = true;
      setZoom(STUDIO_IMAGE_ZOOM_DEFAULT);
      setCropRect(null);
      onClearTool?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Crop failed";
      setCropError(message);
    } finally {
      setCropBusy(false);
    }
  }, [
    cropRect,
    image,
    onClearTool,
    onUpdateImage,
    setZoom,
    worldSize.height,
    worldSize.width,
  ]);

  useEffect(() => {
    if (!cropMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && !cropBusy) {
        event.preventDefault();
        void applyCrop();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyCrop, cropBusy, cropMode]);

  const cancelAdjustment = useCallback(() => {
    onCancelAdjustment?.();
    onClearTool?.();
  }, [onCancelAdjustment, onClearTool]);

  useEffect(() => {
    if (!adjustmentMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && !adjustmentBusy && hasAdjustmentChanges) {
        event.preventDefault();
        onApplyAdjustment?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [adjustmentBusy, adjustmentMode, hasAdjustmentChanges, onApplyAdjustment]);

  useEffect(() => {
    if (!image?.dataUrl) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          "input, textarea, select, [contenteditable='true'], [role='textbox']"
        )
      ) {
        return;
      }

      if (cropMode) {
        event.preventDefault();
        cancelCrop();
        return;
      }

      if (adjustmentMode) {
        event.preventDefault();
        cancelAdjustment();
        return;
      }

      if (layerMoveDragging) {
        event.preventDefault();
        onLayerMoveCancel?.();
        return;
      }

      if (hasSelection(selectionMask)) {
        event.preventDefault();
        onDeselect?.();
        return;
      }

      if (moveLayerMode) {
        event.preventDefault();
        onClearTool?.();
        return;
      }

      if (drawPaintMode || eraserLayerMode || generativeFillMode) {
        event.preventDefault();
        onClearTool?.();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    adjustmentMode,
    drawPaintMode,
    eraserLayerMode,
    generativeFillMode,
    cancelAdjustment,
    cancelCrop,
    cropMode,
    image?.dataUrl,
    layerMoveDragging,
    moveLayerMode,
    onClearTool,
    onDeselect,
    onLayerMoveCancel,
    selectionMask,
  ]);

  useEffect(() => {
    if (layerLocked || cropMode || adjustmentMode) {
      return;
    }
    if (!hasSelection(selectionMask) && !activeLayerMovable) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Delete" || event.key === "Backspace") {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          target.closest(
            "input, textarea, select, [contenteditable='true'], [role='textbox']"
          )
        ) {
          return;
        }
        event.preventDefault();
        onDeleteSelection?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeLayerMovable,
    adjustmentMode,
    cropMode,
    layerLocked,
    onDeleteSelection,
    selectionMask,
  ]);

  useEffect(() => {
    if (!selectionMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key === "d" || event.key === "D") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onDeselect?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDeselect, selectionMode]);

  const adjustmentLabel = "Adjustments";
  const selectedPixels = maskPixelCount(selectionMask);
  const showSelectionActionsBar =
    hasSelection(selectionMask) &&
    !cropMode &&
    !adjustmentMode &&
    !selectionMode &&
    !layerLocked;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#3a3a3a]">
      {image?.dataUrl ? (
        <div
          ref={wheelRootRef}
          className="relative flex min-h-0 flex-1 flex-col"
        >
          <div ref={viewportRef} className="min-h-0 flex-1 overflow-auto">
            <div
              className="relative shrink-0"
              style={{
                width: viewportLayout.outerWidth,
                height: viewportLayout.outerHeight,
              }}
            >
              <div
                className="absolute"
                style={{
                  left: viewportLayout.contentOffsetX,
                  top: viewportLayout.contentOffsetY,
                  width: viewportLayout.contentWidth,
                  height: viewportLayout.contentHeight,
                }}
              >
                <div
                  ref={canvasSurfaceRef}
                  className="absolute"
                  style={{
                    left: STUDIO_IMAGE_VIEW_MARGIN_PX,
                    top: STUDIO_IMAGE_VIEW_MARGIN_PX,
                    width: displaySize.width,
                    height: displaySize.height,
                  }}
                  onDoubleClick={handleCanvasDoubleClick}
                >
                  {useLayerStackDisplay ? (
                    displaySize.pixelMode ? (
                      <StudioPixelCompositeView
                        layers={layers}
                        contentsByLayerId={layerContents}
                        worldWidth={worldSize.width}
                        worldHeight={worldSize.height}
                        displayWidth={displaySize.width}
                        displayHeight={displaySize.height}
                        cellSize={displaySize.cellSize}
                        hiddenLayerId={hiddenLayerId}
                      />
                    ) : (
                      <StudioLayerStackView
                        layers={layers}
                        contentsByLayerId={layerContents}
                        worldWidth={worldSize.width}
                        worldHeight={worldSize.height}
                        displayWidth={displaySize.width}
                        displayHeight={displaySize.height}
                        pixelMode={false}
                        cellSize={displaySize.cellSize}
                        hiddenLayerId={hiddenLayerId}
                      />
                    )
                  ) : (
                    <StudioPixelImageView
                      src={displayDataUrl ?? image.dataUrl}
                      alt={image.name}
                      naturalWidth={worldSize.width}
                      naturalHeight={worldSize.height}
                      displayWidth={displaySize.width}
                      displayHeight={displaySize.height}
                      pixelMode={displaySize.pixelMode}
                      cellSize={displaySize.cellSize}
                      onNaturalSize={handleNaturalSize}
                    />
                  )}
                  {eraserLayerMode && onEraseLayerAtPoint ? (
                    <EraserLayerOverlay
                      interactive={eraserLayerMode}
                      renderScale={displaySize.renderScale}
                      worldWidth={worldSize.width}
                      worldHeight={worldSize.height}
                      onEraseLayerAtPoint={onEraseLayerAtPoint}
                    />
                  ) : null}
                  {drawPaintMode &&
                  drawSettings &&
                  drawToolId &&
                  isPaintDrawToolId(drawToolId) &&
                  onDrawStrokeStart &&
                  onDrawStrokeCommit &&
                  onCompositeDrawCommit ? (
                    <DrawOverlay
                      interactive={drawPaintMode}
                      toolId={drawToolId}
                      worldWidth={worldSize.width}
                      worldHeight={worldSize.height}
                      renderScale={displaySize.renderScale}
                      brushSize={drawSettings.brushSize}
                      color={drawSettings.color}
                      opacity={drawSettings.opacity}
                      hardness={drawSettings.hardness}
                      cloneSource={cloneSourcePoint}
                      compositeDataUrl={cloneCompositeDataUrl}
                      onCloneSourceSet={onCloneSourceSet}
                      onStrokeStart={onDrawStrokeStart}
                      onLayerStrokeCommit={onDrawStrokeCommit}
                      onCompositeStrokeCommit={onCompositeDrawCommit}
                      onDraggingChange={setDrawDragging}
                    />
                  ) : null}
                  {selectionMode && selectionImageData && selectionSettings ? (
                    <SelectionOverlay
                      interactive={selectionMode}
                      toolId={selectionToolId ?? "rect-select"}
                      mask={selectionMask ?? null}
                      imageData={selectionImageData}
                      worldWidth={worldSize.width}
                      worldHeight={worldSize.height}
                      renderScale={displaySize.renderScale}
                      tolerance={selectionSettings.tolerance}
                      brushSize={selectionSettings.brushSize}
                      onMaskChange={(mask) => onSelectionMaskChange?.(mask)}
                      onDraggingChange={
                        selectionMode
                          ? (dragging) => {
                              setSelectionDragging(dragging);
                              onSelectionDraggingChange?.(dragging);
                            }
                          : undefined
                      }
                    />
                  ) : null}
                  {cropMode && cropRect ? (
                    <CropOverlay
                      cropRect={cropRect}
                      worldWidth={worldSize.width}
                      worldHeight={worldSize.height}
                      renderScale={displaySize.renderScale}
                      onChange={setCropRect}
                    />
                  ) : null}
                  {moveLayerMode && activeLayerContent ? (
                    <LayerTransformOverlay
                      content={activeLayerContent}
                      layerDataUrl={activeLayerContent.dataUrl}
                      renderScale={displaySize.renderScale}
                      pixelMode={displaySize.pixelMode}
                      onTransformStart={onLayerMoveStart}
                      onCommit={(transform) => onLayerTransformEnd?.(transform)}
                      onCancel={onLayerMoveCancel}
                      onDraggingChange={setLayerMoveDragging}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div className="flex h-full w-full max-w-4xl items-center justify-center rounded border border-dashed border-[var(--wire-border)] bg-background">
            <p className="text-xs text-muted-foreground">
              Upload an image with + New Image to start editing
            </p>
          </div>
        </div>
      )}

      {cropMode ? (
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          <span>
            Drag handles to crop · Enter apply · Esc cancel
            {cropRect
              ? ` · ${Math.round(cropRect.width)} × ${Math.round(cropRect.height)} px`
              : null}
          </span>
          <div className="flex items-center gap-1.5">
            {cropError ? (
              <span className="text-[10px] text-red-300">{cropError}</span>
            ) : null}
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={cancelCrop}
              disabled={cropBusy}
            >
              Cancel
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              active
              onClick={() => void applyCrop()}
              disabled={cropBusy || !cropRect}
            >
              {cropBusy ? "Applying…" : "Apply crop"}
            </WireButton>
          </div>
        </div>
      ) : null}

      {showSelectionActionsBar ? (
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          <span>
            {selectedPixels.toLocaleString()} px selected
            {selectionBusy ? " · Working…" : null}
            {selectionActionError ? ` · ${selectionActionError}` : null}
          </span>
          <div className="flex items-center gap-1.5">
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={onCropToSelection}
              disabled={selectionBusy}
            >
              Crop
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={onDeleteSelection}
              disabled={selectionBusy}
            >
              {activeLayerMovable ? "Delete layer" : "Delete"}
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={onInvertSelection}
              disabled={selectionBusy}
            >
              Invert
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={() => void onCopySelection?.()}
              disabled={selectionBusy}
            >
              Copy
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={() => void onPaste?.()}
              disabled={selectionBusy}
            >
              Paste
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={onDeselect}
              disabled={selectionBusy}
            >
              Deselect
            </WireButton>
          </div>
        </div>
      ) : null}

      {selectionMode ? (
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          <span>
            {selectionToolLabel(selectionToolId!)}
            {selectedPixels > 0
              ? ` · ${selectedPixels.toLocaleString()} px selected`
              : " · drag or click to select"}
            {selectionBusy ? " · Working…" : null}
          </span>
          <div className="flex items-center gap-1.5">
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={onDeselect}
              disabled={selectionBusy || selectedPixels === 0}
            >
              Deselect
            </WireButton>
            {selectionToolId === "select-subject" ? (
              <WireButton
                className="h-6 px-2 text-[10px]"
                active
                onClick={onSelectSubject}
                disabled={selectionBusy}
              >
                {selectionBusy ? "Detecting…" : "Select Subject"}
              </WireButton>
            ) : null}
          </div>
        </div>
      ) : null}

      {selectionToolId && layerLocked ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-amber-200">
          Unlock the active layer to use {selectionToolLabel(selectionToolId)}.
        </div>
      ) : null}

      {moveLayerMode ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          Drag to move · handles to resize · top knob to rotate · Shift keeps
          aspect · Esc deselects or exits
        </div>
      ) : null}

      {layers.length > 1 && !activeLayerMovable && !layerLocked ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-amber-200">
          Double-click a pasted layer on the canvas to select and transform it.
        </div>
      ) : null}

      {adjustmentMode ? (
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          <span>
            Adjust {adjustmentLabel} in Properties · Enter apply · Esc cancel
            {adjustmentBusy ? " · Updating preview…" : null}
          </span>
          <div className="flex items-center gap-1.5">
            {adjustmentError ? (
              <span className="text-[10px] text-red-300">{adjustmentError}</span>
            ) : null}
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={cancelAdjustment}
              disabled={adjustmentBusy}
            >
              Cancel
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              active
              onClick={() => onApplyAdjustment?.()}
              disabled={adjustmentBusy || !hasAdjustmentChanges}
            >
              {adjustmentBusy ? "Applying…" : "Apply"}
            </WireButton>
          </div>
        </div>
      ) : null}

      {adjustmentsActive && layerLocked ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-amber-200">
          Unlock the active layer to use {adjustmentLabel}.
        </div>
      ) : null}

      {eraserLayerMode ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          Click a layer to delete it · Enable Pixel eraser in Properties to erase
          strokes · Esc to exit
        </div>
      ) : null}

      {drawPaintMode && drawToolId ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          {drawToolId === "clone-stamp" && !cloneSourcePoint
            ? "Alt+click to set clone source, then drag to paint"
            : drawToolId === "clone-stamp"
              ? "Drag to clone · Alt+click to move source · Esc to exit"
              : drawToolId === "spot-heal"
                ? "Paint over blemishes to heal · Esc to exit"
                : drawToolId === "remove"
                  ? "Paint over areas to remove · Esc to exit"
                  : drawToolId === "eraser"
                    ? "Drag to erase strokes on the Draw layer · Esc to exit"
                    : "Drag to paint · Esc to exit brush"}
        </div>
      ) : null}

      {generativeFillMode && !generativeFillReady ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-amber-200">
          Make a selection with a Select tool, then apply Generative Fill.
        </div>
      ) : null}

      {generativeFillReady ? (
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-white/90">
          <span>
            {selectedPixels.toLocaleString()} px selected
            {drawSettings?.prompt?.trim()
              ? ` · “${drawSettings.prompt.trim().slice(0, 48)}${drawSettings.prompt.trim().length > 48 ? "…" : ""}”`
              : " · contextual fill from surroundings"}
            {generativeFillBusy ? " · Filling…" : null}
            {generativeFillError ? ` · ${generativeFillError}` : null}
          </span>
          <div className="flex items-center gap-1.5">
            <WireButton
              className="h-6 px-2 text-[10px]"
              onClick={onDeselect}
              disabled={generativeFillBusy}
            >
              Deselect
            </WireButton>
            <WireButton
              className="h-6 px-2 text-[10px]"
              active
              onClick={onGenerativeFill}
              disabled={generativeFillBusy}
            >
              {generativeFillBusy ? "Applying…" : "Apply fill"}
            </WireButton>
          </div>
        </div>
      ) : null}

      {drawToolId && layerLocked ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-amber-200">
          Unlock the active layer to use {drawToolLabel(drawToolId)}.
        </div>
      ) : null}

      {activeToolId === "crop" && layerLocked ? (
        <div className="flex h-8 shrink-0 items-center border-t border-white/10 bg-[#2d2d2d] px-2 text-[11px] text-amber-200">
          Unlock the active layer to crop.
        </div>
      ) : null}

      {image?.dataUrl ? (
        <StudioImageStatusBar
          zoom={zoom}
          width={worldSize.width}
          height={worldSize.height}
          onZoomChange={setZoomAnchored}
        />
      ) : null}
    </div>
  );
}
