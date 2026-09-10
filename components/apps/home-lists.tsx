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
import type { AiToolId } from "@/lib/ai-tools";
import { type AppId, type AppMeta } from "@/lib/apps";
import { assertNever } from "@/lib/types";
import { AiStage } from "@/components/ai/ai-stage";

const APP_ACCENTS: Record<Exclude<AppId, "home">, string> = {
  email: "#d8b4fe",
  hackernews: "#fb923c",
  rss: "#7dd3fc",
  gcloud: "#93c5fd",
  dropbox: "#60a5fa",
  whatsapp: "#6ee7b7",
};

const AI_ACCENTS: Record<Exclude<AiToolId, "home">, string> = {
  huggingface: "#fbbf24",
  webllm: "#c4b5fd",
  hfnews: "#fda4af",
  spaces: "#67e8f9",
  tools: "#cbd5e1",
  tts: "#6ee7b7",
};

function appPreview(id: Exclude<AppId, "home">, expanded: boolean) {
  switch (id) {
    case "email":
      return <EmailInboxList limit={expanded ? undefined : 3} />;
    case "hackernews":
      return <HackerNewsList limit={expanded ? undefined : 3} />;
    case "rss":
      return <RssHeadlineList limit={expanded ? undefined : 3} />;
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
}: {
  tiles: AppMeta[];
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const onFocus = useCallback((id: string | null) => setFocus(id), []);

  const cards = useMemo<BoardCard[]>(() => {
    return tiles.map((app) => ({
      id: app.id,
      title: app.label,
      kicker: app.blurb,
      accent: APP_ACCENTS[app.id],
      children: appPreview(app.id, focus === app.id),
    }));
  }, [focus, tiles]);

  return (
    <ExpandingBoard
      cards={cards}
      focus={focus}
      onFocus={onFocus}
      secondaryLabel="Connected services"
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
    accent: AI_ACCENTS[tool.id],
    children:
      focus === tool.id ? (
        <AiStage id={tool.id} />
      ) : tool.id === "huggingface" ? (
        <HuggingFaceList limit={3} />
      ) : (
        <p className="text-sm leading-6 text-white/70">{tool.blurb}</p>
      ),
  }));

  return (
    <ExpandingBoard
      cards={cards}
      focus={focus}
      onFocus={onFocus}
      secondaryLabel="More AI tools"
    />
  );
}
