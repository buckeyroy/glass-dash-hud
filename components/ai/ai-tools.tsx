"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useRemoteJson } from "@/hooks/use-remote-json";
import { WEB_LLM_CHOICES } from "@/lib/ai-tools";
import type { HubCard } from "@/lib/hf-hub";
import {
  AppShell,
  RowLink,
  RowList,
  StatusLine,
} from "@/components/apps/shared";

type CardResponse = { items: HubCard[] };

function CardFeed({
  title,
  meta,
  url,
}: {
  title: string;
  meta: string;
  url: string;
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

export function WebLlmTool() {
  const [selected, setSelected] = useState(() => {
    if (typeof window === "undefined") return WEB_LLM_CHOICES[0].id;
    return window.localStorage.getItem("apex-webllm") ?? WEB_LLM_CHOICES[0].id;
  });
  const { data, error, loading } =
    useRemoteJson<CardResponse>("/api/hf-webllm");

  function choose(id: string) {
    setSelected(id);
    window.localStorage.setItem("apex-webllm", id);
  }

  return (
    <AppShell title="Web LLMs" meta="Choice only · runtime later">
      <p className="mb-4 text-sm text-white/70">
        Pick a browser model. Weights are not downloaded yet — this stores your
        choice for a later WebLLM / Transformers.js runtime.
      </p>
      <div className="space-y-2">
        {WEB_LLM_CHOICES.map((model) => {
          const active = selected === model.id;
          return (
            <button
              key={model.id}
              type="button"
              onClick={() => choose(model.id)}
              className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left ${
                active
                  ? "bg-emerald-400 text-emerald-950"
                  : "glass-subtle hover:bg-white/10"
              }`}
            >
              <span>
                <span className="block text-sm font-semibold">{model.name}</span>
                <span
                  className={`mt-0.5 block text-xs ${
                    active ? "text-slate-800" : "text-white/70"
                  }`}
                >
                  {model.runtime} · {model.size}
                </span>
              </span>
              {active ? (
                <span className="text-xs font-medium">Selected</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="mt-6">
        <p className="mb-2 text-xs uppercase tracking-wide text-white/55">
          Transformers.js on the Hub
        </p>
        {loading ? <StatusLine>Loading Hub models…</StatusLine> : null}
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
      </div>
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
    <AppShell title="Spaces" meta="Open in a new tab">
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

export function ToolsTool() {
  return (
    <CardFeed
      title="Tools"
      meta="MCP and tool Spaces"
      url="/api/hf-tools"
    />
  );
}

export function TtsTool() {
  const [phrase, setPhrase] = useState("Apex control panel is ready.");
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
