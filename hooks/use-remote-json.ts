"use client";

import { useEffect, useState } from "react";

type RemoteState<T> = {
  url: string | null;
  data: T | null;
  error: string | null;
};

export function useRemoteJson<T>(url: string | null) {
  const [state, setState] = useState<RemoteState<T>>({
    url: null,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!url) return;
    let cancelled = false;

    fetch(url)
      .then(async (res) => {
        const body = (await res.json()) as T & { error?: string };
        if (!res.ok) {
          throw new Error(body.error ?? "Request failed.");
        }
        if (!cancelled) {
          setState({ url, data: body, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            url,
            data: null,
            error: err instanceof Error ? err.message : "Request failed.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  return {
    data: state.url === url ? state.data : null,
    error: state.url === url ? state.error : null,
    loading: Boolean(url) && state.url !== url,
  };
}
