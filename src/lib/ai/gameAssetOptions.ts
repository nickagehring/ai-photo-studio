import type { PixelPreset } from "@/lib/ai/types";

export const AUTO_OUTPUT_PRESET = 1024 as const;

export const GAME_ASSET_KINDS = [
  {
    id: "sprite",
    label: "Sprite",
    defaultBackground: "transparent",
    prompt:
      "single game sprite, centered character or creature, full body, clear silhouette, isolated subject",
  },
  {
    id: "item",
    label: "Item",
    defaultBackground: "transparent",
    prompt:
      "single game item or pickup object, centered, isolated, readable at small size",
  },
  {
    id: "tile",
    label: "Tile",
    defaultBackground: "opaque",
    prompt:
      "single square game tile for a tilemap, terrain tile asset",
  },
  {
    id: "icon",
    label: "Icon",
    defaultBackground: "transparent",
    prompt:
      "game UI icon, simple readable symbol, centered, high contrast, minimal detail",
  },
  {
    id: "background",
    label: "Background",
    defaultBackground: "opaque",
    prompt:
      "game background scene, wide environment art, no characters in foreground, no UI",
  },
  {
    id: "texture",
    label: "Texture",
    defaultBackground: "opaque",
    prompt:
      "seamless tileable game texture pattern, evenly lit, suitable for repeating",
  },
] as const;

export type GameAssetKind = (typeof GAME_ASSET_KINDS)[number]["id"];

export type GameBackgroundMode = "transparent" | "opaque" | "auto";

export const GAME_VIEW_MODES = [
  {
    id: "flat-2d",
    label: "2D",
    prompt:
      "flat 2D game art, orthographic view, no depth-of-field, designed for a 2D game engine",
  },
  {
    id: "isometric",
    label: "Isometric",
    prompt:
      "isometric 2.5D game art, consistent isometric perspective, suitable for a 2D isometric game",
  },
  {
    id: "3d-rendered",
    label: "3D",
    prompt:
      "3D-rendered game asset with lighting and depth, pre-rendered to a single flat 2D image for use in a 2D game",
  },
  {
    id: "realistic-2d",
    label: "Realistic",
    prompt:
      "realistic 2D game illustration, detailed lighting and textures, photorealistic painted look, still a flat 2D image for a game builder",
  },
] as const;

export type GameViewMode = (typeof GAME_VIEW_MODES)[number]["id"];

export const GAME_ART_STYLES = [
  {
    id: "pixel",
    label: "Pixel",
    prompt: "pixel art, crisp edges, limited color palette, retro game style",
  },
  {
    id: "flat",
    label: "Flat",
    prompt: "flat art, clean vector shapes, bold colors, minimal shading",
  },
  {
    id: "cartoon",
    label: "Cartoon",
    prompt: "cartoon illustration, expressive outlines, playful proportions",
  },
  {
    id: "painted",
    label: "Painted",
    prompt: "hand-painted art, soft shading, storybook game look",
  },
] as const;

export type GameArtStyle = (typeof GAME_ART_STYLES)[number]["id"];

export const GAME_SIZE_OPTIONS: Array<{
  preset: PixelPreset;
  label: string;
}> = [
  { preset: 16, label: "16×16" },
  { preset: 32, label: "32×32" },
  { preset: 64, label: "64×64" },
  { preset: 128, label: "128×128" },
  { preset: 256, label: "256×256" },
  { preset: 512, label: "512×512" },
  { preset: 1024, label: "1024×1024" },
];

export type GameGenerationChoices = {
  assetKind?: GameAssetKind;
  viewMode?: GameViewMode;
  artStyle?: GameArtStyle;
  preset?: PixelPreset;
};

export function isGameAssetKind(value: unknown): value is GameAssetKind {
  return (
    typeof value === "string" &&
    GAME_ASSET_KINDS.some((kind) => kind.id === value)
  );
}

export function isGameViewMode(value: unknown): value is GameViewMode {
  return (
    typeof value === "string" &&
    GAME_VIEW_MODES.some((entry) => entry.id === value)
  );
}

export function isGameArtStyle(value: unknown): value is GameArtStyle {
  return (
    typeof value === "string" &&
    GAME_ART_STYLES.some((entry) => entry.id === value)
  );
}

export function gameAssetKindOption(kind: GameAssetKind) {
  return GAME_ASSET_KINDS.find((entry) => entry.id === kind)!;
}

export function gameViewModeOption(mode: GameViewMode) {
  return GAME_VIEW_MODES.find((entry) => entry.id === mode)!;
}

export function gameArtStyleOption(style: GameArtStyle) {
  return GAME_ART_STYLES.find((entry) => entry.id === style)!;
}

export function buildGameAssetPrompt(
  userPrompt: string,
  choices: GameGenerationChoices
): string {
  const trimmed = userPrompt.trim();
  const parts = [trimmed];

  if (choices.assetKind) {
    parts.push(gameAssetKindOption(choices.assetKind).prompt);
  }
  if (choices.viewMode) {
    parts.push(gameViewModeOption(choices.viewMode).prompt);
  }
  if (choices.artStyle) {
    parts.push(gameArtStyleOption(choices.artStyle).prompt);
  }

  const anyAuto =
    !choices.assetKind || !choices.viewMode || !choices.artStyle;
  if (anyAuto) {
    parts.push(
      "Choose the best 2D game asset type, visual style, perspective, and composition from the description."
    );
  }

  if (choices.assetKind) {
    const background = defaultBackgroundForAssetKind(choices.assetKind);
    parts.push(
      background === "transparent"
        ? "transparent background, no backdrop, no floor shadow"
        : "solid filled background"
    );
  }

  parts.push("Output must be a single flat 2D image for a 2D game builder.");
  return parts.join(". ");
}

export function backgroundForGeneration(
  assetKind?: GameAssetKind
): GameBackgroundMode {
  return assetKind ? defaultBackgroundForAssetKind(assetKind) : "auto";
}

export function defaultBackgroundForAssetKind(
  kind: GameAssetKind
): Exclude<GameBackgroundMode, "auto"> {
  return gameAssetKindOption(kind).defaultBackground;
}

export function outputPresetForGeneration(preset?: PixelPreset): PixelPreset {
  return preset ?? AUTO_OUTPUT_PRESET;
}

export function profileForGeneratedAsset(
  preset: PixelPreset,
  artStyle?: GameArtStyle
): "pixel-art" | "photo" {
  if (!artStyle) return "photo";
  return preset <= 256 && artStyle === "pixel" ? "pixel-art" : "photo";
}

export function countActiveGenerationChoices(
  choices: GameGenerationChoices
): number {
  return (
    Number(Boolean(choices.assetKind)) +
    Number(Boolean(choices.viewMode)) +
    Number(Boolean(choices.artStyle)) +
    Number(Boolean(choices.preset))
  );
}
