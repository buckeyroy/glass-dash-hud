"use client";

import { useEffect, useState } from "react";
import { useHfToken } from "@/hooks/use-hf-token";

export type HfAccount = {
  connected: boolean;
  source: "client" | "env" | null;
  error?: string;
  user?: {
    name: string;
    fullname?: string;
    avatarUrl?: string;
    orgs: string[];
  };
};

type AccountState = {
  token: string | null;
  account: HfAccount | null;
  error: string | null;
};

export function useHfAccount() {
  const { token, setToken, clearToken } = useHfToken();
  const [state, setState] = useState<AccountState>({
    token: null,
    account: null,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    fetch("/api/hf-account", { headers, signal: controller.signal })
      .then(async (res) => {
        const body = (await res.json()) as HfAccount & { error?: string };
        if (!res.ok) {
          throw new Error(
            body.error ?? "Could not verify the Hugging Face token."
          );
        }
        if (!cancelled) {
          setState({
            token,
            account: {
              connected: Boolean(body.connected),
              source: body.source ?? null,
              user: body.user,
            },
            error: body.error ?? null,
          });
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!cancelled) {
          setState({
            token,
            account: null,
            error:
              err instanceof Error
                ? err.message
                : "Could not verify the Hugging Face token.",
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [token]);

  const ready = state.token === token;

  return {
    token,
    setToken,
    clearToken,
    account: ready ? state.account : null,
    error: ready ? state.error : null,
    loading: !ready,
    authHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  };
}

export type HfAccountState = ReturnType<typeof useHfAccount>;
