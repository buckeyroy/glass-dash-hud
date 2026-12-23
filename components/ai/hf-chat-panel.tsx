"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Square, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { HfAccountBar } from "@/components/ai/hf-account-bar";
import { HfModelPicker } from "@/components/ai/hf-model-picker";
import { useHfAccount } from "@/hooks/use-hf-account";
import { useHfChat } from "@/hooks/use-hf-chat";
import { useHfChatModels } from "@/hooks/use-hf-chat-models";
import {
  DEFAULT_HF_CHAT_MODEL,
  formatModelLabel,
} from "@/lib/hf-chat-models";

const STARTER_PROMPTS = [
  "Explain what this dashboard's Spaces panel does.",
  "Summarize the tradeoffs of running models in-browser vs. via Inference Providers.",
  "Write a short Python function that retries a flaky HTTP request.",
];

export function HfChatPanel({ fill = false }: { fill?: boolean }) {
  const { token, account } = useHfAccount();
  const { messages, model, status, error, send, stop, clear, setModel } =
    useHfChat();
  const {
    models,
    live: modelsLive,
    loading: modelsLoading,
    error: modelsError,
    refresh: refreshModels,
  } = useHfChatModels();
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const connected = Boolean(account?.connected);
  const generating = status === "generating";
  const lastMessage = messages[messages.length - 1];

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages.length, lastMessage?.content]);

  // If the saved model is no longer offered by the live catalog, move to the
  // default (or first available) model once the catalog is current.
  useEffect(() => {
    if (!modelsLive || models.length === 0) return;
    if (models.some((choice) => choice.id === model)) return;
    const fallback =
      models.find((choice) => choice.id === DEFAULT_HF_CHAT_MODEL)?.id ??
      models[0].id;
    setModel(fallback);
  }, [model, models, modelsLive, setModel]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!connected || generating || !draft.trim()) return;
    send(draft, token);
    setDraft("");
  }

  function quickPrompt(prompt: string) {
    if (!connected || generating) return;
    send(prompt, token);
  }

  const selectedLabel = formatModelLabel(model);

  return (
    <div
      className={`flex flex-col gap-3${
        fill ? " h-full min-h-0" : ""
      }`}
    >
      <HfAccountBar />

      <HfModelPicker
        models={models}
        value={model}
        onChange={setModel}
        live={modelsLive}
        loading={modelsLoading}
        error={modelsError}
        onRefresh={refreshModels}
      />

      <div
        ref={scrollRef}
        className={`space-y-2 rounded-2xl ${
          fill ? "min-h-0 flex-1 overflow-y-auto" : "max-h-[420px] overflow-y-auto"
        }`}
      >
        {messages.length === 0 ? (
          <div className="glass-subtle rounded-2xl px-4 py-5 text-sm text-white/70">
            <p className="font-medium text-white/85">Start a conversation</p>
            <p className="mt-1 text-xs text-white/55">
              {connected
                ? "Replies stream from Hugging Face Inference Providers using your token. The same chat is mirrored in the floating window."
                : "Connect a Hugging Face token above to chat with Hub models through Inference Providers."}
            </p>
            {connected ? (
              <div className="mt-3 flex flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => quickPrompt(prompt)}
                    className="glass-subtle rounded-xl px-3 py-2 text-left text-xs text-white/75 transition hover:bg-white/10 hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <div
                key={message.id}
                className={`glass-subtle rounded-2xl px-4 py-2.5 text-sm ${
                  isUser ? "bg-emerald-400/10" : ""
                }`}
              >
                <p className="mb-0.5 text-[11px] uppercase tracking-wide text-white/45">
                  {isUser ? "you" : "assistant"}
                </p>
                <p className="whitespace-pre-wrap leading-relaxed text-white/90">
                  {message.content ||
                    (generating && !isUser ? "Thinking…" : "")}
                </p>
              </div>
            );
          })
        )}
      </div>

      {error ? <p className="text-xs text-rose-300">{error}</p> : null}

      <form className="flex items-center gap-2" onSubmit={submit}>
        <div className="glass-subtle flex h-11 flex-1 items-center rounded-full px-4">
          <Input
            value={draft}
            disabled={!connected || generating}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={
              connected
                ? generating
                  ? "Generating…"
                  : `Message ${selectedLabel}`
                : "Connect a token to chat"
            }
            className="h-full border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/50 focus-visible:ring-0"
          />
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            title="Clear conversation"
            aria-label="Clear conversation"
            onClick={clear}
            className="liquid-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/6 text-white/55 hover:bg-white/10 hover:text-white"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
        {generating ? (
          <button
            type="button"
            title="Stop generating"
            aria-label="Stop generating"
            onClick={stop}
            className="liquid-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-400/90 text-rose-950"
          >
            <Square className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="submit"
            title="Send message"
            aria-label="Send message"
            disabled={!connected || !draft.trim()}
            className="liquid-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-emerald-950 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>
    </div>
  );
}
