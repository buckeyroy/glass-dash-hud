"use client";

import { useCallback, useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "@/lib/storage";
import {
  DEFAULT_HF_CHAT_MODEL,
  isHfChatModelId,
} from "@/lib/hf-chat-models";

export type HfChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
};

type HfChatState = {
  messages: HfChatMessage[];
  model: string;
  status: "idle" | "generating";
  error: string | null;
};

const MODEL_KEY = "hud-hf-chat-model-v1";
const DEFAULT_MODEL = DEFAULT_HF_CHAT_MODEL;
const MAX_STORED_MESSAGES = 40;

function readModel(): string {
  const stored = readStoredValue(MODEL_KEY);
  return isHfChatModelId(stored) ? stored : DEFAULT_MODEL;
}

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type StreamChunk = {
  choices?: Array<{
    delta?: { content?: string | null };
    message?: { content?: string | null };
  }>;
};

class HfChatStore {
  private state: HfChatState = {
    messages: [],
    model: readModel(),
    status: "idle",
    error: null,
  };
  private listeners = new Set<() => void>();
  private controller: AbortController | null = null;

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot() {
    return this.state;
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  private update(partial: Partial<HfChatState>) {
    this.state = { ...this.state, ...partial };
    this.notify();
  }

  setModel(model: string) {
    if (!isHfChatModelId(model) || this.state.model === model) return;
    this.update({ model });
    writeStoredValue(MODEL_KEY, model);
  }

  private updateAssistant(id: string, content: string) {
    const messages = this.state.messages.map((message) =>
      message.id === id ? { ...message, content } : message
    );
    this.update({ messages });
  }

  private finish(id: string) {
    const target = this.state.messages.find((message) => message.id === id);
    if (target && !target.content.trim()) {
      this.update({
        messages: this.state.messages.filter((message) => message.id !== id),
        status: "idle",
      });
      return;
    }
    this.update({ status: "idle" });
  }

  private fail(id: string, error: string) {
    const target = this.state.messages.find((message) => message.id === id);
    const messages = target?.content.trim()
      ? this.state.messages
      : this.state.messages.filter((message) => message.id !== id);
    this.update({ messages, status: "idle", error });
  }

  stop() {
    this.controller?.abort();
  }

  clear() {
    this.controller?.abort();
    this.controller = null;
    this.update({ messages: [], status: "idle", error: null });
  }

  async send(text: string, token: string) {
    const content = text.trim();
    if (!content || !token || this.state.status === "generating") return;
    if (this.state.messages.length >= MAX_STORED_MESSAGES) {
      this.update({
        messages: this.state.messages.slice(-MAX_STORED_MESSAGES),
      });
    }

    const userMessage: HfChatMessage = {
      id: makeId(),
      role: "user",
      content,
    };
    const assistantMessage: HfChatMessage = {
      id: makeId(),
      role: "assistant",
      content: "",
    };
    const history = [
      ...this.state.messages.map(({ role, content: prior }) => ({
        role,
        content: prior,
      })),
      { role: "user" as const, content },
    ];
    this.update({
      messages: [...this.state.messages, userMessage, assistantMessage],
      status: "generating",
      error: null,
    });

    const controller = new AbortController();
    this.controller = controller;
    const model = this.state.model;

    try {
      const res = await fetch("/api/hf-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ model, messages: history }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? `Chat request failed (${res.status}).`);
      }

      const contentType = res.headers.get("content-type") ?? "";
      let acc = "";

      if (contentType.includes("application/json")) {
        const json = (await res.json()) as StreamChunk;
        acc =
          json.choices?.[0]?.message?.content ??
          json.choices?.[0]?.delta?.content ??
          "";
        this.updateAssistant(assistantMessage.id, acc);
      } else if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const consumeLine = (rawLine: string) => {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) return;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") return;
          try {
            const chunk = JSON.parse(data) as StreamChunk;
            const delta =
              chunk.choices?.[0]?.delta?.content ??
              chunk.choices?.[0]?.message?.content ??
              "";
            if (delta) {
              acc += delta;
              this.updateAssistant(assistantMessage.id, acc);
            }
          } catch {
            // Ignore keep-alive or malformed lines.
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline !== -1) {
            consumeLine(buffer.slice(0, newline));
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf("\n");
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) consumeLine(buffer);
      }

      if (!acc.trim()) {
        throw new Error("The model returned an empty response.");
      }
      this.finish(assistantMessage.id);
    } catch (err) {
      if (controller.signal.aborted) {
        this.finish(assistantMessage.id);
        return;
      }
      this.fail(
        assistantMessage.id,
        err instanceof Error ? err.message : "Chat request failed."
      );
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }
}

const store = new HfChatStore();
const SERVER_STATE: HfChatState = {
  messages: [],
  model: DEFAULT_MODEL,
  status: "idle",
  error: null,
};

function subscribe(onChange: () => void) {
  return store.subscribe(onChange);
}

export function useHfChat() {
  const state = useSyncExternalStore(
    subscribe,
    () => store.getSnapshot(),
    () => SERVER_STATE
  );

  const send = useCallback((text: string, token: string) => {
    void store.send(text, token);
  }, []);
  const stop = useCallback(() => store.stop(), []);
  const clear = useCallback(() => store.clear(), []);
  const setModel = useCallback((model: string) => store.setModel(model), []);

  return {
    messages: state.messages,
    model: state.model,
    status: state.status,
    error: state.error,
    send,
    stop,
    clear,
    setModel,
  };
}
