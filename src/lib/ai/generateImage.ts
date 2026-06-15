import OpenAI from "openai";
import {
  backgroundForGeneration,
  buildGameAssetPrompt,
  outputPresetForGeneration,
  type GameGenerationChoices,
} from "@/lib/ai/gameAssetOptions";
import type { PixelPreset } from "@/lib/ai/types";
import {
  assertWithinStudioSizeLimit,
  bufferToDataUrl,
  resizeImageNearestNeighbor,
  resizeImageSmooth,
} from "@/lib/ai/resizeImage";

const OPENAI_GENERATION_SIZE = "1024x1024" as const;
const OPENAI_OUTPUT_PX = 1024;
const SMOOTH_DOWNSCALE_THRESHOLD = 512;

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to .env.local and restart the dev server."
    );
  }
  return new OpenAI({ apiKey });
}

export async function generateGameAssetImage(
  request: {
    prompt: string;
  } & GameGenerationChoices
): Promise<{ dataUrl: string; width: number; height: number; mimeType: string }> {
  const { prompt, assetKind, viewMode, artStyle, preset } = request;
  const outputPreset = outputPresetForGeneration(preset);
  const client = getOpenAIClient();
  const fullPrompt = buildGameAssetPrompt(prompt, {
    assetKind,
    viewMode,
    artStyle,
    preset,
  });
  const background = backgroundForGeneration(assetKind);

  const response = await client.images.generate({
    model: "gpt-image-1",
    prompt: fullPrompt,
    size: OPENAI_GENERATION_SIZE,
    quality: "medium",
    output_format: "png",
    background,
    n: 1,
  });

  const b64 = response.data?.[0]?.b64_json;
  if (!b64) {
    throw new Error("OpenAI did not return image data");
  }

  const sourceBuffer = Buffer.from(b64, "base64");
  const outputBuffer: Buffer =
    outputPreset < OPENAI_OUTPUT_PX
      ? outputPreset >= SMOOTH_DOWNSCALE_THRESHOLD
        ? await resizeImageSmooth(sourceBuffer, outputPreset, outputPreset)
        : await resizeImageNearestNeighbor(
            sourceBuffer,
            outputPreset,
            outputPreset
          )
      : sourceBuffer;
  assertWithinStudioSizeLimit(outputBuffer);

  const mimeType = "image/png";
  return {
    dataUrl: bufferToDataUrl(outputBuffer, mimeType),
    width: outputPreset,
    height: outputPreset,
    mimeType,
  };
}

/** @deprecated Use generateGameAssetImage */
export async function generatePixelArtImage(
  prompt: string,
  preset: PixelPreset
): Promise<{ dataUrl: string; width: number; height: number; mimeType: string }> {
  return generateGameAssetImage({ prompt, preset });
}
