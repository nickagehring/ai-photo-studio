export const SPLIT_HANDLE_PX = 4;
export const TOOLS_PANEL_MIN_PX = 0;
export const PROPERTIES_PANEL_MIN_PX = 96;

/** Minimum width for the AI column when both center panes are open. */
export const STUDIO_AI_PANE_MIN_PX = 200;
/** Minimum width for the Image column when both center panes are open. */
export const STUDIO_IMAGE_PANE_MIN_PX = 240;

export type StudioCenterPaneId = "ai" | "image";

export const STUDIO_CENTER_PANE_MIN_PX: Record<StudioCenterPaneId, number> = {
  ai: STUDIO_AI_PANE_MIN_PX,
  image: STUDIO_IMAGE_PANE_MIN_PX,
};

export function studioCenterPaneBudget(
  rowWidth: number,
  visibleCount: number
): number {
  const dividers = Math.max(0, visibleCount - 1) * SPLIT_HANDLE_PX;
  return Math.max(0, rowWidth - dividers);
}

/** Clamp saved AI share so neither pane can collapse below its minimum. */
export function clampStudioDualPaneShare(
  rowWidth: number,
  share: number
): number {
  const budget = studioCenterPaneBudget(rowWidth, 2);
  if (budget <= 0) return 0.5;
  const aiMin = STUDIO_AI_PANE_MIN_PX / budget;
  const aiMax = (budget - STUDIO_IMAGE_PANE_MIN_PX) / budget;
  if (aiMax <= aiMin) return 0.5;
  if (!Number.isFinite(share)) return 0.5;
  return Math.min(aiMax, Math.max(aiMin, share));
}

export function studioDualPaneWidthsFromShare(
  rowWidth: number,
  aiShare: number
): { ai: number; image: number } {
  const budget = studioCenterPaneBudget(rowWidth, 2);
  const clampedShare = clampStudioDualPaneShare(rowWidth, aiShare);
  const ai = Math.round(budget * clampedShare);
  return {
    ai: Math.max(STUDIO_AI_PANE_MIN_PX, ai),
    image: Math.max(STUDIO_IMAGE_PANE_MIN_PX, budget - ai),
  };
}

export function splitHandleClassName(
  orientation: "vertical" | "horizontal"
): string {
  return orientation === "vertical"
    ? "w-1 shrink-0 cursor-col-resize border-x border-[var(--wire-border)] bg-muted hover:bg-[var(--wire-accent-soft)]"
    : "h-1 shrink-0 cursor-row-resize border-y border-[var(--wire-border)] bg-muted hover:bg-[var(--wire-accent-soft)]";
}

export function clampToolsPanelRatio(
  containerHeight: number,
  pointerY: number
): number {
  if (containerHeight <= PROPERTIES_PANEL_MIN_PX + SPLIT_HANDLE_PX) {
    return 0.5;
  }
  const minRatio = TOOLS_PANEL_MIN_PX / containerHeight;
  const maxRatio =
    (containerHeight - PROPERTIES_PANEL_MIN_PX - SPLIT_HANDLE_PX) /
    containerHeight;
  const raw = pointerY / containerHeight;
  return Math.min(maxRatio, Math.max(minRatio, raw));
}
