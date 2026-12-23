"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FALLBACK_HF_CHAT_MODELS,
  isHfChatModelId,
  type HfChatModel,
  type HfModelsResponse,
} from "@/lib/hf-chat-models";

export type HfChatModelsState = {
  models: HfChatModel[];
  live: boolean;
  fetchedAt: string | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
};

type CatalogState = {
  models: HfChatModel[];
  live: boolean;
  fetchedAt: string | null;
  loading: boolean;
  error: string | null;
};

/**
 * Loads the live Hugging Face Router model catalog. Falls back to a small
 * static list while loading or if Hugging Face cannot be reached.
 */
export function useHfChatModels(): HfChatModelsState {
  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState<CatalogState>({
    models: FALLBACK_HF_CHAT_MODELS,
    live: false,
    fetchedAt: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const url =
      refreshKey === 0
        ? "/api/hf-models"
        : `/api/hf-models?refresh=1&t=${refreshKey}`;

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as Partial<
          HfModelsResponse
        > & { error?: string };
        if (!res.ok) {
          throw new Error(body.error ?? "Could not load the model catalog.");
        }
        const models = Array.isArray(body.models)
          ? body.models.filter((model) => model && isHfChatModelId(model.id))
          : [];
        if (models.length === 0) {
          throw new Error("Hugging Face returned no chat models.");
        }
        if (!cancelled) {
          setState({
            models,
            live: true,
            fetchedAt: body.fetchedAt ?? new Date().toISOString(),
            loading: false,
            error: null,
          });
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error:
              err instanceof Error
                ? err.message
                : "Could not load the Hugging Face model catalog.",
          }));
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [refreshKey]);

  const refresh = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setRefreshKey((key) => key + 1);
  }, []);

  return { ...state, refresh };
}
