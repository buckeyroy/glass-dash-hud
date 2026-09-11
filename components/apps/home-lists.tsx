"use client";

import { useCallback, useMemo, useState } from "react";
import {
  DropboxList,
  EmailInboxList,
  GoogleCloudList,
  WhatsAppList,
} from "@/components/apps/integration-apps";
import {
  HackerNewsList,
  HuggingFaceList,
  RssHeadlineList,
} from "@/components/apps/live-apps";
import { TasksList } from "@/components/apps/tasks-app";
import { StreamingList } from "@/components/apps/streaming-app";
import { YouTubeList } from "@/components/apps/youtube-app";
import { PrimeShoppingList } from "@/components/apps/shopping-app";
import { ExpandingBoard, type BoardCard } from "@/components/apps/expanding-board";
import type { AiToolId } from "@/lib/ai-tools";
import { type AppId, type AppMeta } from "@/lib/apps";
import { assertNever } from "@/lib/types";
import { AiStage } from "@/components/ai/ai-stage";
import { useWidgetOrder } from "@/hooks/use-widget-order";
import { HOME_LIST_APPS } from "@/lib/apps";

const APP_ACCENTS: Record<Exclude<AppId, "home">, string> = {
  streaming: "#e50914",
  youtube: "#ff0033",
  primeshopping: "#ff9900",
  email: "#67e8f9",
  hackernews: "#86efac",
  rss: "#60a5fa",
  tasks: "#fbbf24",
  gcloud: "#38bdf8",
  dropbox: "#60a5fa",
  whatsapp: "#34d399",
};

const AI_ACCENTS: Record<Exclude<AiToolId, "home">, string> = {
  huggingface: "#86efac",
  webllm: "#60a5fa",
  hfnews: "#2dd4bf",
  spaces: "#38bdf8",
  tools: "#93c5fd",
  tts: "#4ade80",
};

function appPreview(
  id: Exclude<AppId, "home">,
  expanded: boolean,
  refreshKey: number
) {
  switch (id) {
    case "streaming":
      return <StreamingList compact={!expanded} />;
    case "youtube":
      return <YouTubeList limit={expanded ? undefined : 3} refreshKey={refreshKey} />;
    case "primeshopping":
      return <PrimeShoppingList compact={!expanded} />;
    case "email":
      return (
        <EmailInboxList
          limit={expanded ? undefined : 3}
          refreshKey={refreshKey}
        />
      );
    case "hackernews":
      return (
        <HackerNewsList
          limit={expanded ? undefined : 3}
          refreshKey={refreshKey}
        />
      );
    case "rss":
      return (
        <RssHeadlineList
          limit={expanded ? undefined : 3}
          refreshKey={refreshKey}
        />
      );
    case "gcloud":
      return (
        <GoogleCloudList
          limit={expanded ? undefined : 3}
          refreshKey={refreshKey}
        />
      );
    case "dropbox":
      return (
        <DropboxList
          limit={expanded ? undefined : 3}
          refreshKey={refreshKey}
        />
      );
    case "whatsapp":
      return (
        <WhatsAppList
          limit={expanded ? undefined : 3}
          refreshKey={refreshKey}
        />
      );
    case "tasks":
      return <TasksList limit={expanded ? undefined : 5} />;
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
  const allIds = useMemo(() => tiles.map((t) => t.id), [tiles]);
  const { order, reorderPinned, unpin } = useWidgetOrder(
    "apex-apps-widgets-v1",
    allIds,
    HOME_LIST_APPS
  );

  const cards = useMemo<BoardCard[]>(() => {
    return tiles.map((app) => ({
      id: app.id,
      title: app.label,
      kicker: app.blurb,
      accent: APP_ACCENTS[app.id],
      render: (mode, refreshKey) =>
        appPreview(app.id, mode === "expanded", refreshKey),
    }));
  }, [tiles]);

  return (
    <ExpandingBoard
      cards={cards}
      focus={focus}
      onFocus={onFocus}
      pinnedIds={order.pinned}
      unpinnedIds={order.unpinned}
      onReorderPinned={reorderPinned}
      onUnpin={unpin}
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
  const allIds = useMemo(() => items.map((t) => t.id), [items]);
  const defaultPinned = useMemo(
    () => items.slice(0, 3).map((t) => t.id),
    [items]
  );
  const { order, reorderPinned, unpin } = useWidgetOrder(
    "apex-ai-widgets-v1",
    allIds,
    defaultPinned
  );

  if (items.length === 0) {
    return <p className="text-sm text-white/70">{empty}</p>;
  }

  const cards: BoardCard[] = items.map((tool) => ({
    id: tool.id,
    title: tool.label,
    kicker: tool.blurb,
    accent: AI_ACCENTS[tool.id],
    render: (mode, refreshKey) =>
      mode === "expanded" ? (
        <AiStage key={refreshKey} id={tool.id} />
      ) : tool.id === "huggingface" ? (
        <HuggingFaceList limit={3} refreshKey={refreshKey} />
      ) : (
        <p className="text-sm leading-6 text-white/70">{tool.blurb}</p>
      ),
  }));

  return (
    <ExpandingBoard
      cards={cards}
      focus={focus}
      onFocus={onFocus}
      pinnedIds={order.pinned}
      unpinnedIds={order.unpinned}
      onReorderPinned={reorderPinned}
      onUnpin={unpin}
      secondaryLabel="More AI tools"
    />
  );
}
