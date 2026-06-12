export const STUDIO_IMAGE_ZOOM_MIN = 0.1;
export const STUDIO_IMAGE_ZOOM_MAX = 100;
export const STUDIO_IMAGE_ZOOM_DEFAULT = 1;

/** 1000% and above: nearest-neighbor pixels + grid. */
export const STUDIO_IMAGE_PIXEL_ZOOM_THRESHOLD = 10;

export const STUDIO_IMAGE_VIEW_MARGIN_PX = 32;
export const STUDIO_IMAGE_PAN_HEADROOM_PX = 500;

export function clampStudioImageZoom(zoom: number): number {
  return Math.min(
    STUDIO_IMAGE_ZOOM_MAX,
    Math.max(STUDIO_IMAGE_ZOOM_MIN, zoom)
  );
}

/**
 * Photoshop zoom: 100% = one image pixel maps to one physical screen pixel.
 * Browsers lay out in CSS px, so divide by devicePixelRatio.
 */
export function getStudioRenderScale(
  logicalZoom: number,
  devicePixelRatio: number
): number {
  const dpr = devicePixelRatio > 0 ? devicePixelRatio : 1;
  return logicalZoom / dpr;
}

export function isStudioPixelZoom(logicalZoom: number): boolean {
  return logicalZoom >= STUDIO_IMAGE_PIXEL_ZOOM_THRESHOLD;
}

export function getStudioDisplaySize(
  worldWidth: number,
  worldHeight: number,
  logicalZoom: number,
  devicePixelRatio: number
): {
  width: number;
  height: number;
  cellSize: number;
  renderScale: number;
  pixelMode: boolean;
} {
  const renderScale = getStudioRenderScale(logicalZoom, devicePixelRatio);
  const pixelMode = isStudioPixelZoom(logicalZoom);
  const cellSize = pixelMode ? Math.max(1, Math.round(renderScale)) : renderScale;
  const scale = pixelMode ? cellSize : renderScale;

  return {
    width: worldWidth * scale,
    height: worldHeight * scale,
    cellSize,
    renderScale: scale,
    pixelMode,
  };
}

export function getStudioImageScrollSize(
  worldWidth: number,
  worldHeight: number,
  renderScale: number,
  marginPx = STUDIO_IMAGE_VIEW_MARGIN_PX
) {
  return {
    width: worldWidth * renderScale + 2 * marginPx,
    height: worldHeight * renderScale + 2 * marginPx,
  };
}

export type StudioImageViewportLayout = {
  outerWidth: number;
  outerHeight: number;
  contentWidth: number;
  contentHeight: number;
  contentOffsetX: number;
  contentOffsetY: number;
};

export function getStudioImageViewportLayout(
  worldWidth: number,
  worldHeight: number,
  renderScale: number,
  viewportWidth: number,
  viewportHeight: number,
  marginPx = STUDIO_IMAGE_VIEW_MARGIN_PX
): StudioImageViewportLayout {
  const { width: contentWidth, height: contentHeight } =
    getStudioImageScrollSize(worldWidth, worldHeight, renderScale, marginPx);
  const outerWidth =
    Math.max(contentWidth, viewportWidth) + STUDIO_IMAGE_PAN_HEADROOM_PX * 2;
  const outerHeight =
    Math.max(contentHeight, viewportHeight) + STUDIO_IMAGE_PAN_HEADROOM_PX * 2;
  return {
    outerWidth,
    outerHeight,
    contentWidth,
    contentHeight,
    contentOffsetX: (outerWidth - contentWidth) / 2,
    contentOffsetY: (outerHeight - contentHeight) / 2,
  };
}

export type ViewportScrollSnapshot = {
  scrollLeft: number;
  scrollTop: number;
  clientWidth: number;
  clientHeight: number;
};

export function captureViewportScroll(viewport: HTMLElement): ViewportScrollSnapshot {
  return {
    scrollLeft: viewport.scrollLeft,
    scrollTop: viewport.scrollTop,
    clientWidth: viewport.clientWidth,
    clientHeight: viewport.clientHeight,
  };
}

export function scrollForZoomKeepingPoint(
  before: ViewportScrollSnapshot,
  oldRenderScale: number,
  newRenderScale: number,
  worldWidth: number,
  worldHeight: number,
  anchorX: number,
  anchorY: number,
  marginPx = STUDIO_IMAGE_VIEW_MARGIN_PX
): { scrollLeft: number; scrollTop: number } {
  const z0 = oldRenderScale > 0 ? oldRenderScale : 1;
  const z1 = newRenderScale > 0 ? newRenderScale : 1;
  const { clientWidth: vpW, clientHeight: vpH, scrollLeft, scrollTop } = before;
  if (vpW <= 0 || vpH <= 0) {
    return { scrollLeft, scrollTop };
  }

  const beforeLayout = getStudioImageViewportLayout(
    worldWidth,
    worldHeight,
    z0,
    vpW,
    vpH,
    marginPx
  );
  const afterLayout = getStudioImageViewportLayout(
    worldWidth,
    worldHeight,
    z1,
    vpW,
    vpH,
    marginPx
  );

  const contentX = scrollLeft + anchorX;
  const contentY = scrollTop + anchorY;

  const worldX = (contentX - beforeLayout.contentOffsetX - marginPx) / z0;
  const worldY = (contentY - beforeLayout.contentOffsetY - marginPx) / z0;

  const maxScrollLeft = Math.max(0, afterLayout.outerWidth - vpW);
  const maxScrollTop = Math.max(0, afterLayout.outerHeight - vpH);

  const scrollLeftNext = Math.max(
    0,
    Math.min(
      afterLayout.contentOffsetX + marginPx + worldX * z1 - anchorX,
      maxScrollLeft
    )
  );
  const scrollTopNext = Math.max(
    0,
    Math.min(
      afterLayout.contentOffsetY + marginPx + worldY * z1 - anchorY,
      maxScrollTop
    )
  );

  return { scrollLeft: scrollLeftNext, scrollTop: scrollTopNext };
}

export function getStudioImagePanScrollBounds(
  worldWidth: number,
  worldHeight: number,
  renderScale: number,
  viewportWidth: number,
  viewportHeight: number,
  keepPx = 100,
  marginPx = STUDIO_IMAGE_VIEW_MARGIN_PX
) {
  const layout = getStudioImageViewportLayout(
    worldWidth,
    worldHeight,
    renderScale,
    viewportWidth,
    viewportHeight,
    marginPx
  );
  const canvasLeft = layout.contentOffsetX + marginPx;
  const canvasTop = layout.contentOffsetY + marginPx;
  const canvasRight = canvasLeft + worldWidth * renderScale;
  const canvasBottom = canvasTop + worldHeight * renderScale;
  return {
    minScrollLeft: canvasLeft + keepPx - viewportWidth,
    maxScrollLeft: canvasRight - keepPx,
    minScrollTop: canvasTop + keepPx - viewportHeight,
    maxScrollTop: canvasBottom - keepPx,
  };
}

export function applyScrollAfterZoom(
  viewport: HTMLElement,
  before: ViewportScrollSnapshot,
  oldRenderScale: number,
  newRenderScale: number,
  worldWidth: number,
  worldHeight: number,
  anchorX?: number,
  anchorY?: number
) {
  const ax = anchorX ?? before.clientWidth / 2;
  const ay = anchorY ?? before.clientHeight / 2;
  const next = scrollForZoomKeepingPoint(
    before,
    oldRenderScale,
    newRenderScale,
    worldWidth,
    worldHeight,
    ax,
    ay
  );
  viewport.scrollLeft = next.scrollLeft;
  viewport.scrollTop = next.scrollTop;
}

export function scrollImageToWorldCenter(
  viewport: HTMLElement,
  worldWidth: number,
  worldHeight: number,
  renderScale: number,
  marginPx = STUDIO_IMAGE_VIEW_MARGIN_PX
) {
  const layout = getStudioImageViewportLayout(
    worldWidth,
    worldHeight,
    renderScale,
    viewport.clientWidth,
    viewport.clientHeight,
    marginPx
  );
  viewport.scrollLeft = Math.max(0, (layout.outerWidth - viewport.clientWidth) / 2);
  viewport.scrollTop = Math.max(0, (layout.outerHeight - viewport.clientHeight) / 2);
}
