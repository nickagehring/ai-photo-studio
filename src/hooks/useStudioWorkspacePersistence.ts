"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  saveStudioWorkspaceSnapshot,
  type StudioWorkspaceSnapshot,
} from "@/lib/studioPersistence";

const SAVE_DEBOUNCE_MS = 600;

export function useStudioWorkspacePersistence(
  buildSnapshot: () => StudioWorkspaceSnapshot | null,
  enabled: boolean,
  deps: unknown[]
) {
  const buildRef = useRef(buildSnapshot);
  buildRef.current = buildSnapshot;

  const saveNow = useCallback(async () => {
    const snapshot = buildRef.current();
    if (!snapshot) return;
    try {
      await saveStudioWorkspaceSnapshot(snapshot);
    } catch {
      // Quota or private browsing — ignore so editing keeps working.
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const timer = window.setTimeout(() => {
      void saveNow();
    }, SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- explicit workspace deps
  }, [enabled, saveNow, ...deps]);

  useEffect(() => {
    if (!enabled) return;

    const onPageHide = () => {
      void saveNow();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [enabled, saveNow]);

  return { saveNow };
}
