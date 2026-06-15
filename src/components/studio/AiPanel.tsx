"use client";

import { useCallback, useState } from "react";
import { WireButton } from "@/components/ui/wire-button";
import type { StudioImage } from "@/components/studio/ImageSidebar";
import {
  AiGenerationOptions,
  EMPTY_AI_GENERATION_OPTIONS,
  aiOptionsToChoices,
  type AiGenerationOptionState,
} from "@/components/studio/AiGenerationOptions";
import { generateImageFromPrompt } from "@/lib/ai/clientGenerateImage";
import {
  outputPresetForGeneration,
  profileForGeneratedAsset,
} from "@/lib/ai/gameAssetOptions";
import { isBlankStudioImage } from "@/lib/studioBlankImage";
import { createStudioImageFromParsed } from "@/lib/studioImageFromData";
import { nameFromPrompt, nextImageName } from "@/lib/studioImageNames";

export function AiPanel({
  images,
  activeImage,
  onImageGenerated,
  onFillBlankProject,
  onError,
}: {
  images: StudioImage[];
  activeImage: StudioImage | null;
  onImageGenerated: (image: StudioImage) => void;
  onFillBlankProject: (imageId: string, image: StudioImage) => void;
  onError: (message: string | null) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState<AiGenerationOptionState>(
    EMPTY_AI_GENERATION_OPTIONS
  );
  const [generating, setGenerating] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 4) {
      const message = "Enter at least 4 characters to generate.";
      setLocalError(message);
      onError(message);
      return;
    }

    setGenerating(true);
    setLocalError(null);
    onError(null);

    const choices = aiOptionsToChoices(options);

    try {
      const parsed = await generateImageFromPrompt({
        prompt: trimmed,
        ...choices,
      });
      const outputPreset = outputPresetForGeneration(choices.preset);
      const name = nextImageName(
        images.map((image) => image.name),
        nameFromPrompt(trimmed),
        images.length + 1
      );
      const image = createStudioImageFromParsed(parsed, {
        name,
        profile: profileForGeneratedAsset(outputPreset, choices.artStyle),
        pixelPreset: choices.preset,
        gameAssetKind: choices.assetKind,
        gameViewMode: choices.viewMode,
        gameArtStyle: choices.artStyle,
        source: "ai",
      });
      if (activeImage && isBlankStudioImage(activeImage)) {
        onFillBlankProject(activeImage.id, image);
      } else {
        onImageGenerated(image);
      }
      onError(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Image generation failed";
      setLocalError(message);
      onError(message);
    } finally {
      setGenerating(false);
    }
  }, [
    activeImage,
    images,
    onError,
    onFillBlankProject,
    onImageGenerated,
    options,
    prompt,
  ]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <AiGenerationOptions
          value={options}
          onChange={setOptions}
          disabled={generating}
        />

        {localError ? (
          <p className="mt-3 rounded border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] text-red-700">
            {localError}
          </p>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-[var(--wire-border)] p-2">
        <textarea
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (localError) setLocalError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void handleGenerate();
            }
          }}
          placeholder="Describe your image…"
          rows={4}
          disabled={generating}
          className="mb-2 w-full resize-none rounded border border-[var(--wire-border)] bg-background px-2 py-1.5 text-xs outline-none focus:border-[var(--wire-active-border)] disabled:opacity-60"
        />
        <WireButton
          className="w-full text-xs"
          active
          disabled={generating || prompt.trim().length < 4}
          onClick={() => void handleGenerate()}
        >
          {generating ? "Generating…" : "Generate"}
        </WireButton>
      </div>
    </div>
  );
}
