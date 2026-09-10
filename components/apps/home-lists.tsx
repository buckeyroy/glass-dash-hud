"use client";

import { useCallback, useMemo, useState } from "react";
import {
  DropboxList,
  EmailInboxList,
  GoogleCloudList,
  WhatsAppList,
} from "@/components/apps/mock-apps";
import {
  HackerNewsList,
  HuggingFaceList,
  RssHeadlineList,
} from "@/components/apps/live-apps";
import { ExpandingBoard, type BoardCard } from "@/components/apps/expanding-board";
import { AI_TOOLS, type AiToolId } from "@/lib/ai-tools";
import { type AppId, type AppMeta } from "@/lib/apps";
import { assertNever } from "@/lib/types";
import { AiStage } from "@/components/ai/ai-stage";

const APP_GRADIENTS: Record<Exclude<AppId, "home">, string> = {
  email: "linear-gradient(135deg, #7c5cff 0%, #f3b6d8 100%)",
  hackernews: "linear-gradient(135deg, #fb923c 0%, #f43f5e 100%)",
  rss: "linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)",
  gcloud: "linear-gradient(135deg, #38bdf8 0%, #0ea5e9 100%)",
  dropbox: "linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)",
  whatsapp: "linear-gradient(135deg, #4ade80 0%, #14b8a6 100%)",
};

const AI_GRADIENTS: Record<Exclude<AiToolId, "home">, string> = {
  huggingface: "linear-gradient(135deg, #fbbf24 0%, #f97316 100%)",
  webllm: "linear-gradient(135deg, #a78bfa 0%, #6366f1 100%)",
  hfnews: "linear-gradient(135deg, #fb7185 0%, #c084fc 100%)",
  spaces: "linear-gradient(135deg, #22d3ee 0%, #818cf8 100%)",
  tools: "linear-gradient(135deg, #94a3b8 0%, #64748b 100%)",
  tts: "linear-gradient(135deg, #34d399 0%, #2dd4bf 100%)",
};

function appPreview(id: Exclude<AppId, "home">) {
  switch (id) {
    case "email":
      return <EmailInboxList />;
    case "hackernews":
      return <HackerNewsList />;
    case "rss":
      return <RssHeadlineList />;
    case "gcloud":
      return <GoogleCloudList />;
    case "dropbox":
      return <DropboxList />;
    case "whatsapp":
      return <WhatsAppList />;
    default:
      return assertNever(id);
  }
}

export function AppsHome({
  tiles,
  query,
}: {
  tiles: AppMeta[];
  query: string;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const onFocus = useCallback((id: string | null) => setFocus(id), []);
  if (focus && !tiles.some((app) => app.id === focus)) {
    setFocus(null);
  }

  const cards = useMemo<BoardCard[]>(() => {
    return tiles.map((app) => ({
      id: app.id,
      title: app.label,
      kicker: app.blurb,
      gradient: APP_GRADIENTS[app.id],
      children: appPreview(app.id),
    }));
  }, [tiles]);

  return (
    <ExpandingBoard
      cards={cards}
      focus={focus}
      onFocus={onFocus}
      banner={
        query.trim()
          ? undefined
          : {
              title: "Mail and headlines on one desk",
              subtitle:
                "Click a card to enlarge it. The others slip back and fold behind.",
            }
      }
    />
  );
}

export function AiHome({
  items,
  empty,
}: {
  items: {
    id: Exclude<AiToolId, "home">;
    label: string;
    blurb: string;
  }[];
  empty: string;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const onFocus = useCallback((id: string | null) => setFocus(id), []);

  if (items.length === 0) {
    return <p className="text-sm text-white/70">{empty}</p>;
  }

  const cards = items.map((tool) => ({
    id: tool.id,
    title: tool.label,
    kicker: tool.blurb,
    gradient: AI_GRADIENTS[tool.id],
    children:
      focus === tool.id ? (
        <AiStage id={tool.id} />
      ) : tool.id === "huggingface" ? (
        <HuggingFaceList limit={5} />
      ) : (
        <p className="text-sm leading-6 text-white/70">{tool.blurb}</p>
      ),
  }));

  return (
    <ExpandingBoard
      cards={cards}
      focus={focus}
      onFocus={onFocus}
      banner={
        items.length === AI_TOOLS.length
          ? {
              title: "Hugging Face and the rest of the AI shelf",
              subtitle:
                "Open a card and the others fold away. Hugging Face lives on this panel.",
            }
          : undefined
      }
    />
  );
}
