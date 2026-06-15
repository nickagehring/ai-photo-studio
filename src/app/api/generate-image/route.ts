import { NextResponse } from "next/server";
import { generateGameAssetImage } from "@/lib/ai/generateImage";
import {
  isGameArtStyle,
  isGameAssetKind,
  isGameViewMode,
} from "@/lib/ai/gameAssetOptions";
import { isPixelPreset, type GenerateImageRequest } from "@/lib/ai/types";

const MIN_PROMPT_LENGTH = 4;
const MAX_PROMPT_LENGTH = 2000;

function parseRequest(body: unknown): GenerateImageRequest | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  if (typeof record.prompt !== "string") return null;

  const request: GenerateImageRequest = { prompt: record.prompt };
  if (isPixelPreset(record.preset)) request.preset = record.preset;
  if (isGameAssetKind(record.assetKind)) request.assetKind = record.assetKind;
  if (isGameViewMode(record.viewMode)) request.viewMode = record.viewMode;
  if (isGameArtStyle(record.artStyle)) request.artStyle = record.artStyle;
  return request;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseRequest(body);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const prompt = parsed.prompt.trim();
  if (prompt.length < MIN_PROMPT_LENGTH) {
    return NextResponse.json(
      { error: `Prompt must be at least ${MIN_PROMPT_LENGTH} characters` },
      { status: 400 }
    );
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return NextResponse.json(
      { error: `Prompt must be under ${MAX_PROMPT_LENGTH} characters` },
      { status: 400 }
    );
  }

  try {
    const result = await generateGameAssetImage(parsed);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Image generation failed";

    if (message.includes("OPENAI_API_KEY")) {
      return NextResponse.json({ error: message }, { status: 503 });
    }

    console.error("[generate-image]", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
