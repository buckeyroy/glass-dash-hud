"use client";

import type { AiToolId } from "@/lib/ai-tools";
import { assertNever } from "@/lib/types";
import {
  HfChatTool,
  HfNewsTool,
  SpacesTool,
  ToolsTool,
  TtsTool,
  WebLlmTool,
} from "@/components/ai/ai-tools";
import { HuggingFaceApp } from "@/components/apps/live-apps";

export function AiStage({ id }: { id: Exclude<AiToolId, "home"> }) {
  switch (id) {
    case "huggingface":
      return <HuggingFaceApp />;
    case "webllm":
      return <WebLlmTool />;
    case "hfnews":
      return <HfNewsTool />;
    case "spaces":
      return <SpacesTool />;
    case "hfchat":
      return <HfChatTool />;
    case "tools":
      return <ToolsTool />;
    case "tts":
      return <TtsTool />;
    default:
      return assertNever(id);
  }
}
