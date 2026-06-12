"use client";

import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export const TOOLS_SIDEBAR_WIDTH_PX = 139;

export function ToolsToolbarCluster({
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
        "relative flex h-full w-full shrink-0 items-center px-1",
        className
      )}
    >
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={open ? "Collapse tools sidebar" : "Expand tools sidebar"}
        title={open ? "Collapse tools" : "Expand tools"}
        aria-expanded={open}
        className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded border border-transparent bg-background text-muted-foreground hover:text-foreground"
      >
        {open ? (
          <PanelRightClose className="size-3.5" aria-hidden />
        ) : (
          <PanelRightOpen className="size-3.5" aria-hidden />
        )}
      </button>
      <span className="pointer-events-none absolute inset-x-1 text-center text-[11px] font-medium uppercase text-muted-foreground">
        Tools
      </span>
    </div>
  );
}
