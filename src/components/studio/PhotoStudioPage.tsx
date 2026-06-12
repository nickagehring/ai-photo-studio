"use client";

import { TopNav } from "@/components/layout/TopNav";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";

export function PhotoStudioPage() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <TopNav />
      <StudioWorkspace />
    </div>
  );
}
