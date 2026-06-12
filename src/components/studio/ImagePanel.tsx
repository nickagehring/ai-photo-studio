"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StudioImage } from "@/components/studio/ImageSidebar";
import { StudioImageStatusBar } from "@/components/studio/StudioImageStatusBar";
import { StudioPixelImageView } from "@/components/studio/StudioPixelImageView";
import { useDevicePixelRatio } from "@/hooks/useDevicePixelRatio";
import { useStudioImageZoom } from "@/hooks/useStudioImageZoom";
import {
  getStudioDisplaySize,
  getStudioImageViewportLayout,
  scrollImageToWorldCenter,
  STUDIO_IMAGE_VIEW_MARGIN_PX,
  STUDIO_IMAGE_ZOOM_DEFAULT,
} from "@/lib/studioImageViewport";

export function ImagePanel({ image }: { image?: StudioImage }) {
  const wheelRootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [loadedSize, setLoadedSize] = useState({ width: 0, height: 0 });
  const shouldCenterOnLoadRef = useRef(true);
  const zoomRef = useRef(STUDIO_IMAGE_ZOOM_DEFAULT);
  const devicePixelRatio = useDevicePixelRatio();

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
    shouldCenterOnLoadRef.current = true;
    setLoadedSize({ width: 0, height: 0 });
    setZoom(STUDIO_IMAGE_ZOOM_DEFAULT);
  }, [image?.id, setZoom]);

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
                  className="absolute"
                  style={{
                    left: STUDIO_IMAGE_VIEW_MARGIN_PX,
                    top: STUDIO_IMAGE_VIEW_MARGIN_PX,
                    width: displaySize.width,
                    height: displaySize.height,
                  }}
                >
                  <StudioPixelImageView
                    src={image.dataUrl}
                    alt={image.name}
                    naturalWidth={worldSize.width}
                    naturalHeight={worldSize.height}
                    displayWidth={displaySize.width}
                    displayHeight={displaySize.height}
                    pixelMode={displaySize.pixelMode}
                    cellSize={displaySize.cellSize}
                    onNaturalSize={handleNaturalSize}
                  />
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
