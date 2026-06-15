"use client";

import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { WireButton } from "@/components/ui/wire-button";
import type { GameArtStyle, GameAssetKind, GameViewMode } from "@/lib/ai/gameAssetOptions";
import type { PixelPreset } from "@/lib/ai/types";
import { createStudioImageFromParsed } from "@/lib/studioImageFromData";
import { createBlankStudioImage } from "@/lib/studioBlankImage";
import { nextImageName, nextProjectName } from "@/lib/studioImageNames";
import {
  fileToStudioImage,
  type ParsedStudioImageFile,
} from "@/lib/studioImageUpload";
import { cn } from "@/lib/utils";

export type StudioImageProfile = "pixel-art" | "photo";

export interface StudioImage {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
  profile?: StudioImageProfile;
  pixelPreset?: PixelPreset;
  gameAssetKind?: GameAssetKind;
  gameViewMode?: GameViewMode;
  gameArtStyle?: GameArtStyle;
  source?: "upload" | "ai" | "blank";
}

export function ImageSidebar({
  open,
  images,
  activeImageId,
  onSelectImage,
  onCreateImage,
  onCreateBlankProject,
  onDeleteImage,
  onUploadError,
}: {
  open: boolean;
  images: StudioImage[];
  activeImageId: string | null;
  onSelectImage: (id: string) => void;
  onCreateImage: (image: StudioImage) => void;
  onCreateBlankProject: (image: StudioImage) => void;
  onDeleteImage: (id: string) => void;
  onUploadError?: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<ParsedStudioImageFile | null>(
    null
  );
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!open) return null;

  const handleNewProject = () => {
    const name = nextProjectName(
      images.map((image) => image.name),
      images.length + 1
    );
    onCreateBlankProject(createBlankStudioImage(name));
  };

  const handleImportImage = () => {
    inputRef.current?.click();
  };

  const closeNameDialog = () => {
    setPendingUpload(null);
    setNameDraft("");
    setNameError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const parsed = await fileToStudioImage(file);
      setPendingUpload(parsed);
      setNameDraft(
        nextImageName(
          images.map((image) => image.name),
          parsed.name,
          images.length + 1
        )
      );
      setNameError(null);
      requestAnimationFrame(() => nameInputRef.current?.select());
    } catch (error) {
      onUploadError?.(
        error instanceof Error ? error.message : "Could not upload image"
      );
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  };

  const confirmNamedUpload = () => {
    if (!pendingUpload) return;

    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError("Enter a name.");
      return;
    }
    if (images.some((image) => image.name === trimmed)) {
      setNameError("That name is already in use.");
      return;
    }

    const image = createStudioImageFromParsed(pendingUpload, {
      name: trimmed,
      source: "upload",
    });
    onCreateImage(image);
    onSelectImage(image.id);
    closeNameDialog();
  };

  return (
    <aside className="flex h-full min-h-0 w-full shrink-0 flex-col bg-background">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void onFiles(e.target.files)}
      />

      <div className="flex-1 overflow-y-auto p-1.5">
        {images.length === 0 ? (
          <p className="px-0.5 py-2 text-center text-[11px] leading-snug text-muted-foreground">
            No projects yet. Start with New Project or Import Image.
          </p>
        ) : null}
        <ul className="space-y-1">
          {images.map((image) => (
            <li
              key={image.id}
              className={cn(
                "group relative rounded border",
                activeImageId === image.id
                  ? "border-[var(--wire-active-border)] bg-background text-[var(--wire-accent-text)]"
                  : "border-[var(--wire-border)] bg-background hover:border-[var(--wire-border)]"
              )}
            >
              <button
                type="button"
                onClick={() => onSelectImage(image.id)}
                className="w-full px-1.5 py-1.5 pr-4 text-left text-[12px] leading-tight break-words"
              >
                {image.name}
              </button>
              <button
                type="button"
                aria-label={`Delete ${image.name}`}
                title={`Delete ${image.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPendingDeleteId(image.id);
                }}
                className="absolute right-0.5 top-0.5 rounded p-0.5 text-muted-foreground/60 opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 focus-visible:opacity-100"
              >
                <Trash2 className="size-2.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-[var(--wire-border)] p-1.5">
        <div className="flex gap-1">
          <WireButton
            className="flex-1 bg-background px-1.5 py-1.5 text-[11px] leading-tight hover:bg-background"
            onClick={handleNewProject}
          >
            New Project
          </WireButton>
          <WireButton
            className="flex-1 bg-background px-1.5 py-1.5 text-[11px] leading-tight hover:bg-background"
            onClick={handleImportImage}
            disabled={uploading}
          >
            {uploading ? "Importing…" : "Import Image"}
          </WireButton>
        </div>
      </div>

      {pendingUpload ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/20 p-4">
          <div className="w-full max-w-sm rounded border border-[var(--wire-border)] bg-background p-4 shadow-sm">
            <p className="text-sm font-medium">Name imported image</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {pendingUpload.width}×{pendingUpload.height} · choose a name for this
              project
            </p>
            <label className="mt-3 block text-[11px] font-medium text-foreground">
              Image name
              <input
                ref={nameInputRef}
                value={nameDraft}
                onChange={(e) => {
                  setNameDraft(e.target.value);
                  setNameError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmNamedUpload();
                  if (e.key === "Escape") closeNameDialog();
                }}
                placeholder="My photo"
                className="mt-1 h-8 w-full rounded border border-[var(--wire-border)] bg-background px-2 text-xs outline-none focus:border-[var(--wire-active-border)]"
                autoFocus
              />
            </label>
            {nameError ? (
              <p className="mt-1 text-[10px] text-red-600">{nameError}</p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <WireButton className="px-2 py-1 text-xs" onClick={closeNameDialog}>
                Cancel
              </WireButton>
              <WireButton className="px-2 py-1 text-xs" onClick={confirmNamedUpload}>
                Add image
              </WireButton>
            </div>
          </div>
        </div>
      ) : null}

      {pendingDeleteId ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/20 p-4">
          <div className="w-full max-w-xs rounded border border-[var(--wire-border)] bg-background p-4 shadow-sm">
            <p className="text-sm font-medium">Delete image?</p>
            <p className="mt-1 text-xs text-muted-foreground">
              This removes the image from your list. You can upload another anytime.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <WireButton
                className="px-2 py-1 text-xs"
                onClick={() => setPendingDeleteId(null)}
              >
                Cancel
              </WireButton>
              <WireButton
                className="px-2 py-1 text-xs"
                onClick={() => {
                  onDeleteImage(pendingDeleteId);
                  setPendingDeleteId(null);
                }}
              >
                Delete
              </WireButton>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
