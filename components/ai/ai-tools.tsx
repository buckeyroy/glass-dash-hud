"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useRemoteJson } from "@/hooks/use-remote-json";
import { useWebLlm } from "@/hooks/use-webllm";
import { WEB_LLM_CHOICES } from "@/lib/ai-tools";
import { APP_NAME } from "@/lib/brand";
import type { HubCard } from "@/lib/hf-hub";
import { readStoredValue, writeStoredValue } from "@/lib/storage";
import {
  AppShell,
  RowLink,
  RowList,
  StatusLine,
} from "@/components/apps/shared";
import { SpaceRow } from "@/components/ai/hf-space-window";

type CardResponse = { items: HubCard[] };

const WEBLLM_MODEL_KEY = "hud-webllm";

function CardFeed({
  title,
  meta,
  url,
  spaces = false,
}: {
  title: string;
  meta: string;
  url: string;
  spaces?: boolean;
}) {
  const { data, error, loading } = useRemoteJson<CardResponse>(url);
  return (
    <AppShell title={title} meta={meta}>
      {loading ? <StatusLine>Loading…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data && data.items.length === 0 ? (
        <StatusLine>Nothing to show.</StatusLine>
      ) : null}
      {data?.items.length ? (
        <RowList>
          {data.items.map((item) =>
            spaces ? (
              <SpaceRow
                key={item.id}
                spaceId={item.id}
                title={item.title}
                meta={item.meta}
              />
            ) : (
              <RowLink
                key={item.id}
                href={item.url}
                title={item.title}
                meta={item.meta}
              />
            )
          )}
        </RowList>
      ) : null}
    </AppShell>
  );
}

export function WebLlmTool() {
  const { status, progress, error, messages, loadedModel, load, send } =
    useWebLlm();
  const models = WEB_LLM_CHOICES.filter((m) => m.runtime === "WebLLM");
  const [selected, setSelected] = useState(() => {
    if (typeof window === "undefined") return models[0].id;
    return readStoredValue(WEBLLM_MODEL_KEY) ?? models[0].id;
  });
  const [draft, setDraft] = useState("");

  function choose(id: string) {
    setSelected(id);
    writeStoredValue(WEBLLM_MODEL_KEY, id);
  }

  const busy = status === "loading" || status === "generating";
  const ready = status === "ready" || status === "generating";

  return (
    <AppShell title="Web LLMs" meta="In-browser chat · WebGPU">
      <p className="mb-3 text-sm text-white/70">
        Runs a small model entirely in your browser via WebGPU. The first load
        downloads the model weights (hundreds of MB) and caches them locally.
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        {models.map((model) => {
          const active = selected === model.id;
          return (
            <button
              key={model.id}
              type="button"
              disabled={busy}
              onClick={() => choose(model.id)}
              className={`liquid-btn rounded-full border px-3 py-1.5 text-xs transition disabled:opacity-50 ${
                active
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
                  : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              {model.name} · {model.size}
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => load(selected)}
          disabled={busy || loadedModel === selected}
          className="liquid-btn rounded-full bg-emerald-400 px-4 py-2 text-sm font-medium text-emerald-950 disabled:opacity-50"
        >
          {loadedModel === selected
            ? "Model ready"
            : status === "loading"
              ? "Loading…"
              : "Load model"}
        </button>
        {status === "loading" ? (
          <span className="text-xs text-white/60">{progress}</span>
        ) : null}
      </div>

      {error ? <StatusLine>{error}</StatusLine> : null}
      {status === "unsupported" ? (
        <StatusLine>Tip: WebGPU works in recent desktop Chrome, Edge, or Arc.</StatusLine>
      ) : null}

      {messages.length ? (
        <div className="mb-3 max-h-[360px] space-y-2 overflow-y-auto">
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={`glass-subtle rounded-2xl px-4 py-2.5 text-sm ${
                message.role === "user" ? "bg-emerald-400/10" : ""
              }`}
            >
              <p className="mb-0.5 text-[11px] uppercase tracking-wide text-white/45">
                {message.role}
              </p>
              <p className="whitespace-pre-wrap leading-relaxed text-white/90">
                {message.content ||
                  (status === "generating" ? "…" : "")}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready || status === "generating") return;
          send(draft);
          setDraft("");
        }}
      >
        <div className="glass-subtle flex h-11 flex-1 items-center rounded-full px-4">
          <Input
            value={draft}
            disabled={!ready}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={ready ? "Message the model" : "Load a model to chat"}
            className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
          />
        </div>
        <button
          type="submit"
          disabled={!ready || status === "generating" || !draft.trim()}
          className="liquid-btn rounded-full bg-emerald-400 px-4 text-sm font-medium text-emerald-950 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </AppShell>
  );
}

export function HfNewsTool() {
  return (
    <CardFeed
      title="Hugging Face News"
      meta="Daily papers"
      url="/api/hf-news"
    />
  );
}

export function SpacesTool() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const url = `/api/hf-spaces${query ? `?q=${encodeURIComponent(query)}` : ""}`;
  const { data, error, loading } = useRemoteJson<CardResponse>(url);

  return (
    <AppShell title="Spaces" meta="Open in a floating window">
      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <div className="glass-subtle flex h-10 flex-1 items-center rounded-full px-3">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search Spaces"
            className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
          />
        </div>
        <button
          type="submit"
          className="rounded-full bg-emerald-400 px-4 text-sm font-medium text-emerald-950"
        >
          Go
        </button>
      </form>
      {loading ? <StatusLine>Loading Spaces…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data && data.items.length === 0 ? (
        <StatusLine>No Spaces match that search.</StatusLine>
      ) : null}
      {data?.items.length ? (
        <RowList>
          {data.items.map((item) => (
            <SpaceRow
              key={item.id}
              spaceId={item.id}
              title={item.title}
              meta={item.meta}
            />
          ))}
        </RowList>
      ) : null}
    </AppShell>
  );
}

export function ToolsTool() {
  return (
    <CardFeed
      title="Tools"
      meta="MCP and tool Spaces · open in a floating window"
      url="/api/hf-tools"
      spaces
    />
  );
}

export function TtsTool() {
  const [phrase, setPhrase] = useState(`${APP_NAME} control panel is ready.`);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const { data, error, loading } = useRemoteJson<CardResponse>("/api/hf-tts");

  function speak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechError("This browser has no Web Speech TTS.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(phrase);
    window.speechSynthesis.speak(utterance);
    setSpeechError(null);
  }

  return (
    <AppShell title="Web TTS" meta="Browser voice + Hub models">
      <div className="mb-5 space-y-3">
        <Input
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
          className="glass-subtle h-10 border-white/10 bg-transparent text-white"
        />
        <button
          type="button"
          onClick={speak}
          className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-medium text-emerald-950"
        >
          Speak in this browser
        </button>
        {speechError ? <StatusLine>{speechError}</StatusLine> : null}
      </div>
      {loading ? <StatusLine>Loading Hub voices…</StatusLine> : null}
      {error ? <StatusLine>{error}</StatusLine> : null}
      {data?.items.length ? (
        <RowList>
          {data.items.map((item) => (
            <RowLink
              key={item.id}
              href={item.url}
              title={item.title}
              meta={item.meta}
            />
          ))}
        </RowList>
      ) : null}
    </AppShell>
  );
}
