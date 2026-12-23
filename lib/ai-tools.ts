export type AiToolId =
  | "home"
  | "huggingface"
  | "webllm"
  | "hfnews"
  | "spaces"
  | "hfchat"
  | "tools"
  | "tts";

export type AiToolMeta = {
  id: Exclude<AiToolId, "home">;
  label: string;
  blurb: string;
};

export const AI_TOOLS: AiToolMeta[] = [
  {
    id: "huggingface",
    label: "Hugging Face",
    blurb: "Hub browser · models and search",
  },
  {
    id: "webllm",
    label: "Web LLMs",
    blurb: "Browser models · WebLLM + Transformers.js",
  },
  {
    id: "hfnews",
    label: "HF News",
    blurb: "Daily papers from the Hub",
  },
  {
    id: "spaces",
    label: "Spaces",
    blurb: "Open and run Hugging Face Spaces",
  },
  {
    id: "hfchat",
    label: "HF Chat",
    blurb: "Chat with Hub models · HF Inference Providers",
  },
  {
    id: "tools",
    label: "Tools",
    blurb: "MCP and tool Spaces",
  },
  {
    id: "tts",
    label: "Web TTS",
    blurb: "In-browser speech + Hub voices",
  },
];

export const WEB_LLM_CHOICES = [
  {
    id: "Llama-3.2-1B-Instruct-q4f32_1-MLC",
    name: "Llama 3.2 1B",
    runtime: "WebLLM",
    size: "0.8 GB",
  },
  {
    id: "Llama-3.2-3B-Instruct-q4f32_1-MLC",
    name: "Llama 3.2 3B",
    runtime: "WebLLM",
    size: "1.7 GB",
  },
  {
    id: "Phi-3.5-mini-instruct-q4f16_1-MLC",
    name: "Phi 3.5 Mini",
    runtime: "WebLLM",
    size: "2.1 GB",
  },
  {
    id: "Qwen2.5-1.5B-Instruct-q4f32_1-MLC",
    name: "Qwen2.5 1.5B",
    runtime: "WebLLM",
    size: "1.0 GB",
  },
  {
    id: "Xenova/tiny-random-LlamaForCausalLM",
    name: "Tiny Llama (demo)",
    runtime: "Transformers.js",
    size: "tiny",
  },
] as const;

export type PanelId = "apps" | "ai" | "system";
