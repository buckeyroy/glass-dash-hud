import {
  formatModelLabel,
  formatModelOwner,
  isHfChatModelId,
  type HfChatModel,
  type HfModelsResponse,
} from "@/lib/hf-chat-models";

const ROUTER_MODELS_URL = "https://router.huggingface.co/v1/models";
const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 15_000;

type RouterProvider = {
  provider?: unknown;
  provider_name?: unknown;
  status?: unknown;
  context_length?: unknown;
  is_free?: unknown;
  supports_tools?: unknown;
};

type RouterModel = {
  id?: unknown;
  created?: unknown;
  owned_by?: unknown;
  architecture?: {
    input_modalities?: unknown;
    output_modalities?: unknown;
  } | null;
  reasoning?: unknown;
  providers?: unknown;
};

type CatalogCache = {
  expiresAt: number;
  response: HfModelsResponse;
};

let cache: CatalogCache | null = null;
let inflight: Promise<HfModelsResponse> | null = null;

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

function positiveNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function normalizeModel(raw: RouterModel): HfChatModel | null {
  if (!isHfChatModelId(raw.id)) return null;

  const outputModalities = stringList(raw.architecture?.output_modalities);
  if (outputModalities.length > 0 && !outputModalities.includes("text")) {
    return null;
  }

  const providers = Array.isArray(raw.providers)
    ? (raw.providers as RouterProvider[]).filter((provider) => {
        if (!provider || typeof provider !== "object") return false;
        return provider.status === undefined || provider.status === "live";
      })
    : [];
  if (providers.length === 0) return null;

  const providerNames: string[] = [];
  const seenProviders = new Set<string>();
  for (const provider of providers) {
    const key =
      typeof provider.provider === "string"
        ? provider.provider
        : typeof provider.provider_name === "string"
          ? provider.provider_name
          : "";
    if (!key || seenProviders.has(key)) continue;
    seenProviders.add(key);
    providerNames.push(
      typeof provider.provider_name === "string" ? provider.provider_name : key
    );
  }

  const contextLength = Math.max(
    ...providers.map((provider) => positiveNumber(provider.context_length)),
    0
  );
  const inputModalities = stringList(raw.architecture?.input_modalities);
  const reasoning = Boolean(raw.reasoning);
  const reasoningMandatory =
    typeof raw.reasoning === "object" &&
    raw.reasoning !== null &&
    (raw.reasoning as { mandatory?: unknown }).mandatory === true;

  return {
    id: raw.id,
    name: formatModelLabel(raw.id),
    owner:
      typeof raw.owned_by === "string" && raw.owned_by
        ? raw.owned_by
        : formatModelOwner(raw.id),
    created: positiveNumber(raw.created),
    contextLength,
    providerCount: providerNames.length,
    providers: providerNames.slice(0, 8),
    inputModalities,
    supportsTools: providers.some((provider) => provider.supports_tools === true),
    reasoning,
    reasoningMandatory,
    free: providers.some((provider) => provider.is_free === true),
  };
}

function normalizeModels(payload: unknown): HfChatModel[] {
  const data =
    payload && typeof payload === "object"
      ? (payload as { data?: unknown }).data
      : null;
  if (!Array.isArray(data)) return [];

  const models: HfChatModel[] = [];
  const seen = new Set<string>();
  for (const entry of data) {
    if (!entry || typeof entry !== "object") continue;
    const model = normalizeModel(entry as RouterModel);
    if (!model || seen.has(model.id)) continue;
    seen.add(model.id);
    models.push(model);
  }
  return models;
}

async function fetchRouterModels(): Promise<HfModelsResponse> {
  const res = await fetch(ROUTER_MODELS_URL, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HF Router model lookup failed (${res.status}).`);
  }
  const models = normalizeModels(await res.json());
  if (models.length === 0) {
    throw new Error("HF Router returned no chat models.");
  }
  return {
    models,
    count: models.length,
    fetchedAt: new Date().toISOString(),
    source: "huggingface-router",
  };
}

/**
 * Live list of chat models available through Hugging Face Inference
 * Providers' Router. Cached briefly in memory so the dropdown stays fresh
 * without hitting the Router on every keystroke / request.
 */
export async function getHfRouterModels(options: {
  force?: boolean;
} = {}): Promise<HfModelsResponse> {
  const now = Date.now();
  if (!options.force && cache && cache.expiresAt > now) {
    return cache.response;
  }
  if (options.force) cache = null;

  if (!inflight) {
    inflight = fetchRouterModels()
      .then((response) => {
        cache = { expiresAt: Date.now() + CACHE_TTL_MS, response };
        return response;
      })
      .finally(() => {
        inflight = null;
      });
  }

  try {
    return await inflight;
  } catch (err) {
    if (cache) return cache.response;
    throw err;
  }
}
