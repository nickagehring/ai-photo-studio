export const SPLIT_HANDLE_PX = 4;
export const TOOLS_PANEL_MIN_PX = 0;
export const PROPERTIES_PANEL_MIN_PX = 96;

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
