"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function WireButton({
  className,
  active,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "rounded border px-3 py-2 text-sm text-foreground transition-colors",
        active
          ? "border-[var(--wire-active-border)] bg-[var(--wire-active-bg)] text-[var(--wire-accent-text)]"
          : "border-[var(--wire-border)] bg-background hover:bg-muted",
        className
      )}
      {...props}
    />
  );
}
