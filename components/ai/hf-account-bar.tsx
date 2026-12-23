"use client";

import { useState } from "react";
import { ExternalLink, Eye, EyeOff, KeyRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useHfAccount } from "@/hooks/use-hf-account";

export function HfAccountBar() {
  const { token, account, loading, error, setToken, clearToken } = useHfAccount();
  const [draft, setDraft] = useState("");
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState(false);

  const connected = Boolean(account?.connected);
  const usingEnv = connected && account?.source === "env" && !token;
  const showForm = !connected || editing;

  function save(event: React.FormEvent) {
    event.preventDefault();
    const next = draft.trim();
    if (!next) return;
    setToken(next);
    setDraft("");
    setEditing(false);
  }

  if (!showForm) {
    const user = account?.user;
    const orgs = user?.orgs ?? [];
    return (
      <div className="glass-subtle mb-4 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3">
        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
        <span className="min-w-0 text-sm text-white/85">
          Connected as{" "}
          <span className="font-medium text-white">
            @{user?.name ?? "account"}
          </span>
          {usingEnv ? " · via HF_TOKEN" : ""}
        </span>
        {orgs.length ? (
          <span className="text-xs text-white/50">
            · {orgs.length} org{orgs.length === 1 ? "" : "s"}
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setDraft("");
              setVisible(false);
            }}
            className="rounded-full bg-white/8 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/12 hover:text-white"
          >
            {usingEnv ? "Override token" : "Change token"}
          </button>
          {usingEnv ? null : (
            <button
              type="button"
              onClick={() => {
                clearToken();
                setEditing(false);
              }}
              className="rounded-full bg-white/8 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/12 hover:text-white"
            >
              Disconnect
            </button>
          )}
        </span>
      </div>
    );
  }

  return (
    <div className="glass-subtle mb-4 rounded-2xl px-4 py-3.5">
      <p className="mb-2 flex items-center gap-2 text-sm text-white/85">
        <KeyRound className="h-4 w-4 text-emerald-300" />
        {loading
          ? "Checking Hugging Face token…"
          : "Connect your Hugging Face account"}
      </p>
      <form className="flex gap-2" onSubmit={save}>
        <div className="glass-subtle flex h-10 flex-1 items-center rounded-full px-3">
          <Input
            type={visible ? "text" : "password"}
            value={draft}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="hf_… user access token"
            className="h-full flex-1 border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/45 focus-visible:ring-0"
          />
          <button
            type="button"
            title={visible ? "Hide token" : "Show token"}
            aria-label={visible ? "Hide token" : "Show token"}
            onClick={() => setVisible((value) => !value)}
            className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/45 hover:bg-white/10 hover:text-white"
          >
            {visible ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        <button
          type="submit"
          disabled={!draft.trim()}
          className="liquid-btn rounded-full bg-emerald-400 px-4 text-sm font-medium text-emerald-950 disabled:opacity-50"
        >
          Save
        </button>
        {token && editing ? (
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setDraft("");
            }}
            className="rounded-full bg-white/8 px-3 text-sm text-white/70 hover:bg-white/12"
          >
            Cancel
          </button>
        ) : null}
      </form>
      {error ? (
        <p className="mt-2 text-xs text-rose-300">{error}</p>
      ) : (
        <p className="mt-2 text-xs text-white/50">
          Create a read token at{" "}
          <a
            href="https://huggingface.co/settings/tokens"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200"
          >
            huggingface.co/settings/tokens
            <ExternalLink className="h-3 w-3" />
          </a>
          . It stays in this browser and is only sent to this dashboard&apos;s
          API routes to reach Hugging Face.
        </p>
      )}
    </div>
  );
}
