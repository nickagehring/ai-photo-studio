/** Active pane / toggle highlight — explicit classes (Tailwind v4-safe). */
export const STUDIO_PANE_ACTIVE_CLASS =
  "border-2 border-[var(--wire-active-border)] bg-[var(--wire-active-bg)] text-[var(--wire-accent-text)] shadow-sm";

export const STUDIO_PANE_INACTIVE_CLASS =
  "border border-[var(--wire-border)] bg-background text-muted-foreground hover:border-[var(--wire-active-border)] hover:bg-[var(--wire-active-bg)]";
