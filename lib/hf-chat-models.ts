/**
 * Shared, client-safe Hugging Face chat model catalog types and helpers.
 *
 * The live catalog is served by /api/hf-models (which mirrors
 * https://router.huggingface.co/v1/models). The fallback entries below keep
 * the picker usable when the catalog cannot be fetched.
 */

export type HfChatModel = {
  id: string;
  name: string;
  owner: string;
  created: number;
  contextLength: number;
  providerCount: number;
  providers: string[];
  inputModalities: string[];
  supportsTools: boolean;
  reasoning: boolean;
  reasoningMandatory: boolean;
  free: boolean;
};

export type HfModelsResponse = {
  models: HfChatModel[];
  count: number;
  fetchedAt: string;
  source: "huggingface-router";
};

export const DEFAULT_HF_CHAT_MODEL = "meta-llama/Llama-3.3-70B-Instruct";

const MODEL_ID_PATTERN =
  /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.:-]*$/;

export function isHfChatModelId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 200 &&
    MODEL_ID_PATTERN.test(value)
  );
}

export function formatModelLabel(id: string): string {
  const slash = id.indexOf("/");
  return slash === -1 ? id : id.slice(slash + 1) || id;
}

export function formatModelOwner(id: string): string {
  const slash = id.indexOf("/");
  return slash === -1 ? "" : id.slice(0, slash);
}

export function formatContextLength(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return "";
  if (tokens >= 1_000_000) {
    const millions = Math.round((tokens / 1_000_000) * 10) / 10;
    return `${millions}M`;
  }
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return `${tokens}`;
}

export const FALLBACK_HF_CHAT_MODELS: HfChatModel[] = [
  {
    id: "meta-llama/Llama-3.3-70B-Instruct",
    name: "Llama-3.3-70B-Instruct",
    owner: "meta-llama",
    created: 1732637327,
    contextLength: 131072,
    providerCount: 6,
    providers: [],
    inputModalities: ["text"],
    supportsTools: true,
    reasoning: false,
    reasoningMandatory: false,
    free: false,
  },
  {
    id: "meta-llama/Llama-3.1-8B-Instruct",
    name: "Llama-3.1-8B-Instruct",
    owner: "meta-llama",
    created: 1721292960,
    contextLength: 131072,
    providerCount: 4,
    providers: [],
    inputModalities: ["text"],
    supportsTools: true,
    reasoning: false,
    reasoningMandatory: false,
    free: false,
  },
  {
    id: "Qwen/Qwen3.5-9B",
    name: "Qwen3.5-9B",
    owner: "Qwen",
    created: 1772197106,
    contextLength: 262144,
    providerCount: 3,
    providers: [],
    inputModalities: ["text", "image"],
    supportsTools: true,
    reasoning: true,
    reasoningMandatory: false,
    free: false,
  },
  {
    id: "google/gemma-4-26B-A4B-it",
    name: "gemma-4-26B-A4B-it",
    owner: "google",
    created: 1773264357,
    contextLength: 262144,
    providerCount: 13,
    providers: [],
    inputModalities: ["text", "image"],
    supportsTools: true,
    reasoning: true,
    reasoningMandatory: false,
    free: false,
  },
  {
    id: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
    name: "Llama-4-Scout-17B-16E-Instruct",
    owner: "meta-llama",
    created: 1743600857,
    contextLength: 327680,
    providerCount: 1,
    providers: [],
    inputModalities: ["text", "image"],
    supportsTools: false,
    reasoning: false,
    reasoningMandatory: false,
    free: false,
  },
  {
    id: "google/gemma-3-4b-it",
    name: "gemma-3-4b-it",
    owner: "google",
    created: 1740086407,
    contextLength: 131072,
    providerCount: 2,
    providers: [],
    inputModalities: ["text", "image"],
    supportsTools: false,
    reasoning: false,
    reasoningMandatory: false,
    free: false,
  },
];
