"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export const IMAGE_SIDEBAR_WIDTH_PX = 90;

export function ImagesToolbarCluster({
  open,
  onOpenChange,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full shrink-0 items-center justify-between gap-0.5 px-1",
        className
      )}
    >
      <span className="whitespace-nowrap text-[11px] font-medium uppercase text-muted-foreground">
        Images
      </span>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={open ? "Collapse images sidebar" : "Expand images sidebar"}
        title={open ? "Collapse images" : "Expand images"}
        aria-expanded={open}
        className="flex size-6 shrink-0 items-center justify-center rounded border border-transparent bg-background text-muted-foreground hover:text-foreground"
      >
        {open ? (
          <PanelLeftClose className="size-3.5" aria-hidden />
        ) : (
          <PanelLeftOpen className="size-3.5" aria-hidden />
        )}
      </button>
    </div>
  );
}
