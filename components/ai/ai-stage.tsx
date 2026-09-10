"use client";

import type { AiToolId } from "@/lib/ai-tools";
import { assertNever } from "@/lib/types";
import {
  HfNewsTool,
  SpacesTool,
  ToolsTool,
  TtsTool,
  WebLlmTool,
} from "@/components/ai/ai-tools";

export function AiStage({ id }: { id: Exclude<AiToolId, "home"> }) {
  switch (id) {
    case "webllm":
      return <WebLlmTool />;
    case "hfnews":
      return <HfNewsTool />;
    case "spaces":
      return <SpacesTool />;
    case "tools":
      return <ToolsTool />;
    case "tts":
      return <TtsTool />;
    default:
      return assertNever(id);
  }
}
