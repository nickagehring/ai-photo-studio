"use client";

import { useState } from "react";
import { StudioToolDropdown } from "@/components/studio/StudioToolDropdown";
import {
  STUDIO_TOOL_GROUPS,
  type StudioToolGroupId,
} from "@/lib/studioToolCatalog";

export function StudioToolsPanel({
  activeToolId,
  onSelectTool,
}: {
  activeToolId: string | null;
  onSelectTool: (toolId: string) => void;
}) {
  const [openGroupId, setOpenGroupId] = useState<StudioToolGroupId | null>("image");

  return (
    <div className="flex flex-col gap-1">
      {STUDIO_TOOL_GROUPS.map((group) => (
        <StudioToolDropdown
          key={group.id}
          group={group}
          open={openGroupId === group.id}
          onOpenChange={(next) => setOpenGroupId(next ? group.id : null)}
          activeToolId={activeToolId}
          onSelectTool={onSelectTool}
        />
      ))}
    </div>
  );
}
