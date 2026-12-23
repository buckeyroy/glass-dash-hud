"use client";

import { useState } from "react";
import { MessageSquareText, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { HfAccountBar } from "@/components/ai/hf-account-bar";
import { HfChatPanel } from "@/components/ai/hf-chat-panel";
import { useFavoriteSpaces } from "@/hooks/use-favorite-spaces";
import { useHfAccount } from "@/hooks/use-hf-account";
import { useHfChatWindow } from "@/hooks/use-hf-window";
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

type CardResponse = { items: HubCard[]; query?: string };

const SPACE_ID_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function SegmentedButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`liquid-btn rounded-full border px-3 py-1.5 text-xs transition ${
        active
          ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-100"
          : "border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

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
  const { favorites, add, addMany } = useFavoriteSpaces();
  const { token, account } = useHfAccount();
  const [view, setView] = useState<"favorites" | "mine" | "browse">(
    "favorites"
  );
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [addDraft, setAddDraft] = useState("");
  const [lookupId, setLookupId] = useState<string | null>(null);
  const [mineRefresh, setMineRefresh] = useState(0);
  const connected = Boolean(account?.connected);

  const browseUrl =
    view === "browse"
      ? `/api/hf-spaces${query ? `?q=${encodeURIComponent(query)}` : ""}`
      : null;
  const mineUrl = view === "mine" && connected ? "/api/hf-spaces?mine=1" : null;
  const lookupUrl = lookupId
    ? `/api/hf-spaces?id=${encodeURIComponent(lookupId)}`
    : null;

  const browse = useRemoteJson<CardResponse>(browseUrl);
  const mine = useRemoteJson<CardResponse>(mineUrl, mineRefresh, token);
  const lookup = useRemoteJson<CardResponse>(lookupUrl);
  const mineItems = mine.data?.items ?? [];

  return (
    <AppShell title="Spaces" meta={`${favorites.length} favorite${favorites.length === 1 ? "" : "s"}`}>
      <div className="mb-4 flex flex-wrap gap-2">
        <SegmentedButton
          active={view === "favorites"}
          onClick={() => setView("favorites")}
        >
          Favorites ({favorites.length})
        </SegmentedButton>
        <SegmentedButton
          active={view === "mine"}
          onClick={() => setView("mine")}
        >
          My Spaces
        </SegmentedButton>
        <SegmentedButton
          active={view === "browse"}
          onClick={() => setView("browse")}
        >
          Browse
        </SegmentedButton>
      </div>

      {view === "favorites" ? (
        <>
          <form
            className="mb-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const id = addDraft.trim();
              if (!SPACE_ID_PATTERN.test(id)) return;
              setLookupId(id);
              setAddDraft("");
            }}
          >
            <div className="glass-subtle flex h-10 flex-1 items-center rounded-full px-3">
              <Input
                value={addDraft}
                onChange={(event) => setAddDraft(event.target.value)}
                placeholder="Add Space by owner/name"
                className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/55 focus-visible:ring-0"
              />
            </div>
            <button
              type="submit"
              disabled={!SPACE_ID_PATTERN.test(addDraft.trim())}
              className="liquid-btn rounded-full bg-emerald-400 px-4 text-sm font-medium text-emerald-950 disabled:opacity-50"
            >
              Add
            </button>
          </form>
          {lookup.loading ? <StatusLine>Looking up Space…</StatusLine> : null}
          {lookup.error ? <StatusLine>{lookup.error}</StatusLine> : null}
          {lookup.data?.items[0] ? (
            <div className="glass-subtle mb-4 flex items-center gap-2 rounded-2xl px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {lookup.data.items[0].id}
                </span>
                <span className="mt-0.5 block text-xs text-white/60">
                  {lookup.data.items[0].meta}
                </span>
              </span>
              {favorites.some((item) => item.id === lookup.data?.items[0]?.id) ? (
                <span className="text-xs text-emerald-300">In favorites</span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const item = lookup.data?.items[0];
                      if (!item) return;
                      add({ id: item.id, title: item.title, meta: item.meta });
                      setLookupId(null);
                    }}
                    className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-medium text-emerald-950"
                  >
                    Add to favorites
                  </button>
                  <button
                    type="button"
                    onClick={() => setLookupId(null)}
                    className="rounded-full bg-white/8 px-3 py-1.5 text-xs text-white/70 hover:bg-white/12"
                  >
                    Dismiss
                  </button>
                </>
              )}
            </div>
          ) : null}
          {favorites.length === 0 ? (
            <StatusLine>
              No favorite Spaces yet. Star a Space while browsing, paste an
              owner/name above, or load your account Spaces from My Spaces.
            </StatusLine>
          ) : (
            <RowList>
              {favorites.map((space) => (
                <SpaceRow
                  key={space.id}
                  spaceId={space.id}
                  title={space.title}
                  meta={space.meta}
                />
              ))}
            </RowList>
          )}
        </>
      ) : null}

      {view === "browse" ? (
        <>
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
          {browse.loading ? <StatusLine>Loading Spaces…</StatusLine> : null}
          {browse.error ? <StatusLine>{browse.error}</StatusLine> : null}
          {browse.data && browse.data.items.length === 0 ? (
            <StatusLine>No Spaces match that search.</StatusLine>
          ) : null}
          {browse.data?.items.length ? (
            <RowList>
              {browse.data.items.map((item) => (
                <SpaceRow
                  key={item.id}
                  spaceId={item.id}
                  title={item.title}
                  meta={item.meta}
                />
              ))}
            </RowList>
          ) : null}
        </>
      ) : null}

      {view === "mine" ? (
        <>
          <HfAccountBar />
          {!connected ? (
            <StatusLine>
              Connect a Hugging Face token to pull the Spaces on your account
              and its organizations, including private Spaces you can access.
            </StatusLine>
          ) : null}
          {mine.loading ? <StatusLine>Loading your Spaces…</StatusLine> : null}
          {mine.error ? <StatusLine>{mine.error}</StatusLine> : null}
          {mineItems.length ? (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-white/55">
                  {mineItems.length} Space{mineItems.length === 1 ? "" : "s"}{" "}
                  for @{mine.data?.query}
                </span>
                <span className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMineRefresh((value) => value + 1)}
                    className="rounded-full bg-white/8 px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/12 hover:text-white"
                  >
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addMany(
                        mineItems.map((item) => ({
                          id: item.id,
                          title: item.title,
                          meta: item.meta,
                        }))
                      )
                    }
                    className="liquid-btn inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-medium text-emerald-950"
                  >
                    <Star className="h-3.5 w-3.5" />
                    Add all to favorites
                  </button>
                </span>
              </div>
              <RowList>
                {mineItems.map((item) => (
                  <SpaceRow
                    key={item.id}
                    spaceId={item.id}
                    title={item.title}
                    meta={item.meta}
                  />
                ))}
              </RowList>
            </>
          ) : null}
          {mine.data && mineItems.length === 0 ? (
            <StatusLine>
              No Spaces found on the @{mine.data.query} account yet.
            </StatusLine>
          ) : null}
        </>
      ) : null}
    </AppShell>
  );
}

export function HfChatTool() {
  const { show } = useHfChatWindow();

  return (
    <AppShell title="HF Chat" meta="Hugging Face Inference Providers">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="text-xs text-white/55">
          The same conversation stays in sync between this panel and the
          floating HF Chat window.
        </p>
        <button
          type="button"
          onClick={show}
          className="liquid-btn ml-auto inline-flex items-center gap-1.5 rounded-full bg-purple-300/15 px-3 py-1.5 text-xs font-medium text-purple-100 ring-1 ring-purple-300/35 transition hover:bg-purple-300/25"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          Open floating window
        </button>
      </div>
      <HfChatPanel />
    </AppShell>
  );
}

export function ToolsTool() {
  const { show } = useHfChatWindow();
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="text-xs text-white/55">
          Spaces listed here open in the drag-and-resize floating window. A
          quick chat launcher uses the HF token in Settings → HF Chat.
        </p>
        <button
          type="button"
          onClick={show}
          className="liquid-btn ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-xs text-white/75 transition hover:bg-white/12 hover:text-white"
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          Open HF Chat
        </button>
      </div>
      <CardFeed
        title="Tools"
        meta="MCP and tool Spaces · open in a floating window"
        url="/api/hf-tools"
        spaces
      />
    </>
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
