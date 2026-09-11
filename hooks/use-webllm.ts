"use client";

import { useCallback, useRef, useState } from "react";

// Loaded from the CDN at runtime (browser dynamic import) so we don't add a
// heavy npm dependency or bundle it. Requires WebGPU + downloads model weights.
const WEBLLM_CDN = "https://esm.run/@mlc-ai/web-llm";

export type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

export type WebLlmStatus =
  | "idle"
  | "loading"
  | "ready"
  | "generating"
  | "error"
  | "unsupported";

type InitProgress = { text?: string; progress?: number };

type Engine = {
  chat: {
    completions: {
      create: (options: {
        messages: ChatMessage[];
        stream: true;
        temperature?: number;
      }) => Promise<
        AsyncIterable<{ choices?: { delta?: { content?: string } }[] }>
      >;
    };
  };
};

type WebLlmModule = {
  CreateMLCEngine: (
    modelId: string,
    options: { initProgressCallback: (progress: InitProgress) => void }
  ) => Promise<Engine>;
};

export function useWebLlm() {
  const [status, setStatus] = useState<WebLlmStatus>("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadedModel, setLoadedModel] = useState<string | null>(null);
  const engineRef = useRef<Engine | null>(null);

  const load = useCallback(async (modelId: string) => {
    setError(null);
    if (typeof navigator === "undefined" || !("gpu" in navigator)) {
      setStatus("unsupported");
      setError(
        "WebGPU isn't available in this browser. Use desktop Chrome or Edge."
      );
      return;
    }
    setStatus("loading");
    setProgress("Initializing…");
    try {
      const webllm = (await import(/* webpackIgnore: true */ WEBLLM_CDN)) as WebLlmModule;
      const engine = await webllm.CreateMLCEngine(modelId, {
        initProgressCallback: (p) => {
          setProgress(
            p.text ?? `${Math.round((p.progress ?? 0) * 100)}% downloaded`
          );
        },
      });
      engineRef.current = engine;
      setLoadedModel(modelId);
      setStatus("ready");
      setProgress("");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "Could not load the model."
      );
    }
  }, []);

  const send = useCallback(
    async (text: string) => {
      const engine = engineRef.current;
      const trimmed = text.trim();
      if (!engine || !trimmed || status === "generating") return;
      const history: ChatMessage[] = [
        ...messages,
        { role: "user", content: trimmed },
      ];
      setMessages([...history, { role: "assistant", content: "" }]);
      setStatus("generating");
      try {
        const stream = await engine.chat.completions.create({
          messages: history,
          stream: true,
          temperature: 0.7,
        });
        let acc = "";
        for await (const chunk of stream) {
          acc += chunk.choices?.[0]?.delta?.content ?? "";
          setMessages((current) => {
            const copy = current.slice();
            copy[copy.length - 1] = { role: "assistant", content: acc };
            return copy;
          });
        }
        setStatus("ready");
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : "Generation failed.");
      }
    },
    [messages, status]
  );

  const reset = useCallback(() => setMessages([]), []);

  return { status, progress, error, messages, loadedModel, load, send, reset };
}
