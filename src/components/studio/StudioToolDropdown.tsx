"use client";

import { WireButton } from "@/components/ui/wire-button";
import type { StudioToolGroup } from "@/lib/studioToolCatalog";
import {
  STUDIO_PANE_ACTIVE_CLASS,
  STUDIO_PANE_INACTIVE_CLASS,
} from "@/lib/studioUi";
import { cn } from "@/lib/utils";

function toolItemClass(active: boolean) {
  return cn(
    "h-auto min-h-8 w-full px-1.5 py-1.5 text-left text-[11px] leading-tight",
    active ? STUDIO_PANE_ACTIVE_CLASS : STUDIO_PANE_INACTIVE_CLASS
  );
}

export function StudioToolDropdown({
  group,
  open,
  onOpenChange,
  activeToolId,
  onSelectTool,
}: {
  group: StudioToolGroup;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeToolId: string | null;
  onSelectTool: (toolId: string) => void;
}) {
  const activeInGroup = group.tools.some((tool) => tool.id === activeToolId);

  return (
    <div>
      <WireButton
        type="button"
        onClick={() => onOpenChange(!open)}
        className={cn(
          "h-auto min-h-8 w-full px-1.5 py-1.5 text-[12px] leading-tight",
          open || activeInGroup ? STUDIO_PANE_ACTIVE_CLASS : STUDIO_PANE_INACTIVE_CLASS
        )}
      >
        {group.label}
        <span className="ml-1 text-muted-foreground" aria-hidden>
          {open ? "▾" : "▸"}
        </span>
      </WireButton>

      {open ? (
        <div className="mt-1 flex flex-col gap-1 border-l-2 border-[var(--wire-border)] pl-1.5">
          {group.tools.map((tool) => (
            <WireButton
              key={tool.id}
              type="button"
              title={tool.description}
              onClick={() => onSelectTool(tool.id)}
              className={toolItemClass(activeToolId === tool.id)}
            >
              {tool.label}
            </WireButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}
