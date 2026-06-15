"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  applyScrollAfterZoom,
  captureViewportScroll,
  clampStudioImageZoom,
  getStudioDisplaySize,
  getStudioImagePanScrollBounds,
  STUDIO_IMAGE_ZOOM_DEFAULT,
  STUDIO_IMAGE_ZOOM_MIN,
  type ViewportScrollSnapshot,
} from "@/lib/studioImageViewport";

type ScrollAnchor = {
  before: ViewportScrollSnapshot;
  oldZoom: number;
  anchorX: number;
  anchorY: number;
};

type UseStudioImageZoomOptions = {
  wheelRootRef?: RefObject<HTMLDivElement | null>;
  mountKey?: string | null;
  devicePixelRatio?: number;
  /** When false, wheel zoom/pan is disabled (e.g. during crop). */
  interactionEnabled?: boolean;
  initialZoom?: number;
};

function wheelDeltaPixels(e: WheelEvent): number {
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return e.deltaY * 16;
  }
  if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return e.deltaY * 400;
  }
  return e.deltaY;
}

function isEditableWheelTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      "input, textarea, select, [contenteditable='true'], [role='textbox']"
    )
  );
}

function renderScaleForZoom(
  logicalZoom: number,
  devicePixelRatio: number,
  worldWidth: number,
  worldHeight: number
): number {
  return getStudioDisplaySize(
    worldWidth,
    worldHeight,
    logicalZoom,
    devicePixelRatio
  ).renderScale;
}

export function useStudioImageZoom(
  viewportRef: RefObject<HTMLDivElement | null>,
  viewportSize: { width: number; height: number },
  worldSize: { width: number; height: number },
  options: UseStudioImageZoomOptions = {}
) {
  const {
    wheelRootRef,
    mountKey,
    devicePixelRatio = 1,
    interactionEnabled = true,
    initialZoom,
  } = options;
  const [zoom, setZoom] = useState(() =>
    clampStudioImageZoom(initialZoom ?? STUDIO_IMAGE_ZOOM_DEFAULT)
  );
  const scrollAnchorRef = useRef<ScrollAnchor | null>(null);
  const wheelDeltaAccumRef = useRef(0);
  const wheelAnchorRef = useRef<{ anchorX: number; anchorY: number } | null>(
    null
  );
  const wheelRafRef = useRef<number | null>(null);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const dprRef = useRef(devicePixelRatio);
  dprRef.current = devicePixelRatio;
  const worldSizeRef = useRef(worldSize);
  worldSizeRef.current = worldSize;

  const zoomMin = STUDIO_IMAGE_ZOOM_MIN;

  useLayoutEffect(() => {
    const anchor = scrollAnchorRef.current;
    if (!anchor) return;
    scrollAnchorRef.current = null;

    const vp = viewportRef.current;
    if (!vp) return;

    const oldScale = renderScaleForZoom(
      anchor.oldZoom,
      devicePixelRatio,
      worldSize.width,
      worldSize.height
    );
    const newScale = renderScaleForZoom(
      zoom,
      devicePixelRatio,
      worldSize.width,
      worldSize.height
    );

    applyScrollAfterZoom(
      vp,
      anchor.before,
      oldScale,
      newScale,
      worldSize.width,
      worldSize.height,
      anchor.anchorX,
      anchor.anchorY
    );
  }, [zoom, devicePixelRatio, viewportRef, worldSize.width, worldSize.height]);

  const setZoomAnchored = useCallback(
    (next: number | ((z: number) => number)) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const before = captureViewportScroll(vp);

      setZoom((z) => {
        const raw = typeof next === "function" ? next(z) : next;
        const newZ = clampStudioImageZoom(raw);
        if (Math.abs(newZ - z) < 0.0001) return z;
        scrollAnchorRef.current = {
          before,
          oldZoom: z,
          anchorX: before.clientWidth / 2,
          anchorY: before.clientHeight / 2,
        };
        return newZ;
      });
    },
    [viewportRef]
  );

  const processWheelZoom = useCallback(() => {
    const accum = wheelDeltaAccumRef.current;
    wheelDeltaAccumRef.current = 0;
    const pointer = wheelAnchorRef.current;
    if (accum === 0 || !pointer) return;

    const vp = viewportRef.current;
    if (!vp) return;

    const before = captureViewportScroll(vp);

    setZoom((z) => {
      const newZ = clampStudioImageZoom(z * Math.exp(-accum * 0.01));
      if (Math.abs(newZ - z) < 0.0001) return z;
      scrollAnchorRef.current = {
        before,
        oldZoom: z,
        anchorX: pointer.anchorX,
        anchorY: pointer.anchorY,
      };
      return newZ;
    });
  }, [viewportRef]);

  const handleWheelZoom = useCallback(
    (e: WheelEvent) => {
      if (!interactionEnabled) return;
      if (isEditableWheelTarget(e.target)) return;

      const vp = viewportRef.current;
      if (!vp) return;

      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        const rect = vp.getBoundingClientRect();
        wheelAnchorRef.current = {
          anchorX: e.clientX - rect.left,
          anchorY: e.clientY - rect.top,
        };
        wheelDeltaAccumRef.current += wheelDeltaPixels(e);

        if (wheelRafRef.current != null) return;

        wheelRafRef.current = requestAnimationFrame(() => {
          wheelRafRef.current = null;
          processWheelZoom();
        });
      } else {
        vp.scrollLeft += e.deltaX;
        vp.scrollTop += e.deltaY;

        const { width: ww, height: wh } = worldSizeRef.current;
        const scale = renderScaleForZoom(
          zoomRef.current,
          dprRef.current,
          ww,
          wh
        );
        const bounds = getStudioImagePanScrollBounds(
          ww,
          wh,
          scale,
          vp.clientWidth,
          vp.clientHeight
        );
        vp.scrollLeft = Math.max(
          bounds.minScrollLeft,
          Math.min(vp.scrollLeft, bounds.maxScrollLeft)
        );
        vp.scrollTop = Math.max(
          bounds.minScrollTop,
          Math.min(vp.scrollTop, bounds.maxScrollTop)
        );
      }
    },
    [interactionEnabled, processWheelZoom, viewportRef]
  );

  useEffect(() => {
    if (!interactionEnabled || !mountKey || viewportSize.width === 0) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;
    let raf = 0;

    const tryAttach = () => {
      if (disposed) return;
      const root = wheelRootRef?.current ?? viewportRef.current;
      const vp = viewportRef.current;
      if (!root || !vp) {
        raf = requestAnimationFrame(tryAttach);
        return;
      }

      const onWheel = (e: WheelEvent) => handleWheelZoom(e);
      root.addEventListener("wheel", onWheel, { passive: false, capture: true });
      cleanup = () =>
        root.removeEventListener("wheel", onWheel, { capture: true });
    };

    tryAttach();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cleanup?.();
    };
  }, [
    interactionEnabled,
    viewportRef,
    wheelRootRef,
    handleWheelZoom,
    viewportSize.width,
    viewportSize.height,
    mountKey,
  ]);

  useEffect(() => {
    return () => {
      if (wheelRafRef.current != null) {
        cancelAnimationFrame(wheelRafRef.current);
      }
    };
  }, []);

  return { zoom, setZoom, setZoomAnchored, zoomMin };
}
