"use client";

import { useState } from "react";
import { WireButton } from "@/components/ui/wire-button";

function WavyPlaceholder() {
  return (
    <svg
      viewBox="0 0 200 32"
      className="h-5 w-full text-muted-foreground/40"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path
        d="M0 16 Q25 4 50 16 T100 16 T150 16 T200 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

export function AiPanel() {
  const [prompt, setPrompt] = useState("");

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <div className="space-y-1.5">
          <WavyPlaceholder />
          <WavyPlaceholder />
          <WavyPlaceholder />
          <WavyPlaceholder />
        </div>
      </div>
      <div className="shrink-0 border-t border-[var(--wire-border)] p-2">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask anything…"
          className="mb-2 h-7 w-full rounded border border-[var(--wire-border)] bg-background px-2 text-xs outline-none focus:border-[var(--wire-active-border)]"
        />
        <WireButton className="w-full text-xs" onClick={() => setPrompt("")}>
          + Ask Anything
        </WireButton>
      </div>
    </div>
  );
}
