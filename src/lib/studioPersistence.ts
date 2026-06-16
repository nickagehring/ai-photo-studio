import type { StudioImage } from "@/components/studio/ImageSidebar";
import type { StudioLayerContentById } from "@/lib/studioLayerContent";
import { parseStudioLayerContent } from "@/lib/studioLayerContent";
import type { StudioLayer } from "@/lib/studioLayerModel";
import { clampStudioImageZoom } from "@/lib/studioImageViewport";
import { isPixelPreset } from "@/lib/ai/types";
import {
  isGameArtStyle,
  isGameAssetKind,
  isGameViewMode,
} from "@/lib/ai/gameAssetOptions";

export type StudioPaneId = "ai" | "image";

export type StudioImageViewState = {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
};

export type StudioWorkspaceSnapshot = {
  version: 1;
  images: StudioImage[];
  activeImageId: string | null;
  layersByImageId: Record<string, StudioLayer[]>;
  layerContentByImageId: Record<string, StudioLayerContentById>;
  activeLayerIdByImageId: Record<string, string>;
  activeToolId: string | null;
  viewByImageId: Record<string, StudioImageViewState>;
  chrome: {
    imagesOpen: boolean;
    toolsOpen: boolean;
    panesOpen: Record<StudioPaneId, boolean>;
    paneWidths: Partial<Record<StudioPaneId, number>>;
    dualPaneShare: number | null;
    toolsPanelRatio: number;
  };
};

const DB_NAME = "ai-photo-studio";
const DB_VERSION = 1;
const STORE_NAME = "workspace";
const SNAPSHOT_KEY = "workspace-v1";

const DEFAULT_CHROME: StudioWorkspaceSnapshot["chrome"] = {
  imagesOpen: true,
  toolsOpen: true,
  panesOpen: { ai: true, image: true },
  paneWidths: {},
  dualPaneShare: null,
  toolsPanelRatio: 0.55,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseStudioImage(value: unknown): StudioImage | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.dataUrl !== "string" ||
    typeof value.width !== "number" ||
    typeof value.height !== "number" ||
    typeof value.mimeType !== "string"
  ) {
    return null;
  }
  const image: StudioImage = {
    id: value.id,
    name: value.name,
    dataUrl: value.dataUrl,
    width: value.width,
    height: value.height,
    mimeType: value.mimeType,
  };
  if (value.profile === "pixel-art" || value.profile === "photo") {
    image.profile = value.profile;
  }
  if (isPixelPreset(value.pixelPreset)) {
    image.pixelPreset = value.pixelPreset;
  }
  if (isGameAssetKind(value.gameAssetKind)) {
    image.gameAssetKind = value.gameAssetKind;
  }
  if (isGameViewMode(value.gameViewMode)) {
    image.gameViewMode = value.gameViewMode;
  }
  if (isGameArtStyle(value.gameArtStyle)) {
    image.gameArtStyle = value.gameArtStyle;
  }
  if (value.source === "upload" || value.source === "ai" || value.source === "blank") {
    image.source = value.source;
  }
  return image;
}

function parseStudioLayer(value: unknown): StudioLayer | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.visible !== "boolean" ||
    typeof value.locked !== "boolean" ||
    typeof value.opacity !== "number"
  ) {
    return null;
  }
  const kind = value.kind;
  if (kind !== "image" && kind !== "adjustment" && kind !== "drawing") return null;
  return {
    id: value.id,
    name: value.name,
    kind,
    visible: value.visible,
    locked: value.locked,
    opacity: value.opacity,
  };
}

function parseViewState(value: unknown): StudioImageViewState | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.zoom !== "number" ||
    typeof value.scrollLeft !== "number" ||
    typeof value.scrollTop !== "number"
  ) {
    return null;
  }
  return {
    zoom: clampStudioImageZoom(value.zoom),
    scrollLeft: Math.max(0, value.scrollLeft),
    scrollTop: Math.max(0, value.scrollTop),
  };
}

export function parseStudioWorkspaceSnapshot(
  raw: unknown
): StudioWorkspaceSnapshot | null {
  if (!isRecord(raw) || raw.version !== 1) return null;

  const imagesRaw = Array.isArray(raw.images) ? raw.images : [];
  const images = imagesRaw
    .map(parseStudioImage)
    .filter((image): image is StudioImage => image != null);

  let activeImageId =
    typeof raw.activeImageId === "string" ? raw.activeImageId : null;
  if (activeImageId && !images.some((image) => image.id === activeImageId)) {
    activeImageId = images[0]?.id ?? null;
  }
  if (!activeImageId && images.length > 0) {
    activeImageId = images[0]!.id;
  }

  const imageIds = new Set(images.map((image) => image.id));

  const layersByImageId: Record<string, StudioLayer[]> = {};
  if (isRecord(raw.layersByImageId)) {
    for (const [imageId, layers] of Object.entries(raw.layersByImageId)) {
      if (!imageIds.has(imageId) || !Array.isArray(layers)) continue;
      const parsed = layers
        .map(parseStudioLayer)
        .filter((layer): layer is StudioLayer => layer != null);
      if (parsed.length > 0) layersByImageId[imageId] = parsed;
    }
  }

  const activeLayerIdByImageId: Record<string, string> = {};
  if (isRecord(raw.activeLayerIdByImageId)) {
    for (const [imageId, layerId] of Object.entries(raw.activeLayerIdByImageId)) {
      if (!imageIds.has(imageId) || typeof layerId !== "string") continue;
      const layers = layersByImageId[imageId];
      if (layers?.some((layer) => layer.id === layerId)) {
        activeLayerIdByImageId[imageId] = layerId;
      }
    }
  }

  const layerContentByImageId: Record<string, StudioLayerContentById> = {};
  if (isRecord(raw.layerContentByImageId)) {
    for (const [imageId, contents] of Object.entries(raw.layerContentByImageId)) {
      if (!imageIds.has(imageId) || !isRecord(contents)) continue;
      const layers = layersByImageId[imageId];
      if (!layers?.length) continue;
      const parsed: StudioLayerContentById = {};
      for (const [layerId, content] of Object.entries(contents)) {
        if (!layers.some((layer) => layer.id === layerId)) continue;
        const layerContent = parseStudioLayerContent(content);
        if (layerContent) parsed[layerId] = layerContent;
      }
      if (Object.keys(parsed).length > 0) {
        layerContentByImageId[imageId] = parsed;
      }
    }
  }

  const viewByImageId: Record<string, StudioImageViewState> = {};
  if (isRecord(raw.viewByImageId)) {
    for (const [imageId, view] of Object.entries(raw.viewByImageId)) {
      if (!imageIds.has(imageId)) continue;
      const parsed = parseViewState(view);
      if (parsed) viewByImageId[imageId] = parsed;
    }
  }

  const chromeRaw = isRecord(raw.chrome) ? raw.chrome : {};
  const panesOpenRaw = isRecord(chromeRaw.panesOpen) ? chromeRaw.panesOpen : {};
  const paneWidthsRaw = isRecord(chromeRaw.paneWidths) ? chromeRaw.paneWidths : {};

  const chrome: StudioWorkspaceSnapshot["chrome"] = {
    imagesOpen:
      typeof chromeRaw.imagesOpen === "boolean"
        ? chromeRaw.imagesOpen
        : DEFAULT_CHROME.imagesOpen,
    toolsOpen:
      typeof chromeRaw.toolsOpen === "boolean"
        ? chromeRaw.toolsOpen
        : DEFAULT_CHROME.toolsOpen,
    panesOpen: {
      ai: typeof panesOpenRaw.ai === "boolean" ? panesOpenRaw.ai : true,
      image:
        typeof panesOpenRaw.image === "boolean" ? panesOpenRaw.image : true,
    },
    paneWidths: {
      ai: typeof paneWidthsRaw.ai === "number" ? paneWidthsRaw.ai : undefined,
      image:
        typeof paneWidthsRaw.image === "number" ? paneWidthsRaw.image : undefined,
    },
    dualPaneShare:
      typeof chromeRaw.dualPaneShare === "number" &&
      Number.isFinite(chromeRaw.dualPaneShare)
        ? Math.min(0.85, Math.max(0.15, chromeRaw.dualPaneShare))
        : null,
    toolsPanelRatio:
      typeof chromeRaw.toolsPanelRatio === "number" &&
      chromeRaw.toolsPanelRatio >= 0 &&
      chromeRaw.toolsPanelRatio <= 1
        ? chromeRaw.toolsPanelRatio
        : DEFAULT_CHROME.toolsPanelRatio,
  };

  const activeToolId =
    typeof raw.activeToolId === "string" ? raw.activeToolId : null;

  return {
    version: 1,
    images,
    activeImageId,
    layersByImageId,
    layerContentByImageId,
    activeLayerIdByImageId,
    activeToolId,
    viewByImageId,
    chrome,
  };
}

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open studio database"));
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

export async function loadStudioWorkspaceSnapshot(): Promise<StudioWorkspaceSnapshot | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  try {
    const db = await openStudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
      request.onsuccess = () => {
        db.close();
        resolve(parseStudioWorkspaceSnapshot(request.result));
      };
      request.onerror = () => {
        db.close();
        reject(request.error ?? new Error("Could not read studio snapshot"));
      };
    });
  } catch {
    return null;
  }
}

export async function saveStudioWorkspaceSnapshot(
  snapshot: StudioWorkspaceSnapshot
): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(snapshot, SNAPSHOT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Could not save studio snapshot"));
    };
  });
}

export async function clearStudioWorkspaceSnapshot(): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(SNAPSHOT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Could not clear studio snapshot"));
    };
  });
}
