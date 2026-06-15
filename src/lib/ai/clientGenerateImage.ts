import type { GenerateImageRequest } from "@/lib/ai/types";
import type { ParsedStudioImageFile } from "@/lib/studioImageUpload";

export async function generateImageFromPrompt(
  request: GenerateImageRequest,
  signal?: AbortSignal
): Promise<ParsedStudioImageFile> {
  const response = await fetch("/api/generate-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });

  let payload: {
    error?: string;
    dataUrl?: string;
    width?: number;
    height?: number;
    mimeType?: string;
  };
  try {
    payload = await response.json();
  } catch {
    throw new Error("Could not read generation response");
  }

  if (!response.ok) {
    throw new Error(payload.error ?? "Image generation failed");
  }

  if (
    typeof payload.dataUrl !== "string" ||
    typeof payload.width !== "number" ||
    typeof payload.height !== "number" ||
    typeof payload.mimeType !== "string"
  ) {
    throw new Error("Invalid image response from server");
  }

  return {
    name: "",
    dataUrl: payload.dataUrl,
    width: payload.width,
    height: payload.height,
    mimeType: payload.mimeType,
  };
}
