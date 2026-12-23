import { NextRequest } from "next/server";
import { resolveHfToken } from "@/lib/hf-auth";
import { isHfChatModelId } from "@/lib/hf-chat-models";

const ROLES = new Set(["user", "assistant", "system"]);
const MAX_MESSAGES = 40;
const MAX_TOTAL_CHARS = 60_000;
const MAX_TOKENS = 1024;

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

type UpstreamError = {
  error?: string | { message?: string };
  message?: string;
  detail?: string;
};

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function parseMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  if (value.length > MAX_MESSAGES) return null;
  const messages: ChatMessage[] = [];
  let totalChars = 0;
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const candidate = entry as { role?: unknown; content?: unknown };
    if (
      typeof candidate.role !== "string" ||
      !ROLES.has(candidate.role) ||
      typeof candidate.content !== "string"
    ) {
      return null;
    }
    const content = candidate.content.trim();
    if (!content) return null;
    totalChars += content.length;
    if (totalChars > MAX_TOTAL_CHARS) return null;
    messages.push({
      role: candidate.role as ChatMessage["role"],
      content,
    });
  }
  return messages;
}

function friendlyError(status: number, detail: string): string {
  if (status === 401) {
    return "Hugging Face rejected that token. Check that it is valid and has read access.";
  }
  if (status === 402 || status === 403) {
    return (
      detail ||
      "This Hugging Face account does not have access to Inference Providers (check your plan or credits)."
    );
  }
  if (status === 429) {
    return "Hugging Face rate-limited the request. Wait a moment and try again.";
  }
  if (status === 404) {
    return "That model is not available through Inference Providers right now.";
  }
  if (status === 503) {
    return "The model is loading or temporarily unavailable. Try again in a moment.";
  }
  return detail || `Hugging Face returned an error (${status}).`;
}

export async function POST(request: NextRequest) {
  const { token } = resolveHfToken(request);
  if (!token) {
    return errorResponse(
      "Add a Hugging Face token in HF Chat to start chatting.",
      401
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }

  const body = (payload ?? {}) as { model?: unknown; messages?: unknown };
  const model = typeof body.model === "string" ? body.model : "";
  if (!isHfChatModelId(model)) {
    return errorResponse("Pick a chat model from the dropdown.", 400);
  }
  const messages = parseMessages(body.messages);
  if (!messages) {
    return errorResponse("Send a valid conversation.", 400);
  }

  try {
    const upstream = await fetch(
      "https://router.huggingface.co/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          temperature: 0.7,
          max_tokens: MAX_TOKENS,
        }),
      }
    );

    if (!upstream.ok) {
      const text = await upstream.text();
      let detail = "";
      try {
        const parsed = JSON.parse(text) as UpstreamError;
        detail =
          typeof parsed.error === "string"
            ? parsed.error
            : parsed.error?.message ?? parsed.message ?? parsed.detail ?? "";
      } catch {
        detail = text.slice(0, 300);
      }
      return errorResponse(
        friendlyError(upstream.status, detail),
        upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502
      );
    }

    if (!upstream.body) {
      return errorResponse("Hugging Face returned an empty reply.", 502);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") ??
          "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return errorResponse("Hugging Face chat is unreachable right now.", 502);
  }
}
