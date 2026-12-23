"use client";

import { useMemo } from "react";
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
import {
  ExpandingBoard,
  type BoardCard,
  type WidgetMode,
} from "@/components/apps/expanding-board";
import type { AiToolId } from "@/lib/ai-tools";
import { type AppId, type AppMeta } from "@/lib/apps";
import { assertNever } from "@/lib/types";
import { AiStage } from "@/components/ai/ai-stage";
import { HfChatPanel } from "@/components/ai/hf-chat-panel";
import { SpaceRow } from "@/components/ai/hf-space-window";
import { RowList } from "@/components/apps/shared";
import { useFavoriteSpaces } from "@/hooks/use-favorite-spaces";
import { useWidgetOrder } from "@/hooks/use-widget-order";
import { BOARD_CONFIG } from "@/lib/boards";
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
  hfchat: "#c084fc",
  tools: "#93c5fd",
  tts: "#4ade80",
};

function appPreview(
  id: Exclude<AppId, "home">,
  mode: WidgetMode,
  refreshKey: number
) {
  const expanded = mode === "expanded";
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
  const allIds = useMemo(() => tiles.map((t) => t.id), [tiles]);
  const { order, reorderPinned, unpin, unpinMany, restoreAll } =
    useWidgetOrder(BOARD_CONFIG.apps.orderKey, allIds, HOME_LIST_APPS);

  const cards = useMemo<BoardCard[]>(() => {
    return tiles.map((app) => ({
      id: app.id,
      title: app.label,
      kicker: app.blurb,
      accent: APP_ACCENTS[app.id],
      render: (mode, refreshKey) => appPreview(app.id, mode, refreshKey),
    }));
  }, [tiles]);

  return (
    <ExpandingBoard
      cards={cards}
      sizesKey={BOARD_CONFIG.apps.sizesKey}
      pinnedIds={order.pinned}
      unpinnedIds={order.unpinned}
      onReorderPinned={reorderPinned}
      onUnpin={unpin}
      onUnpinMany={unpinMany}
      onRestoreAll={restoreAll}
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
  const allIds = useMemo(() => items.map((t) => t.id), [items]);
  const defaultPinned = useMemo(
    () => items.slice(0, 3).map((t) => t.id),
    [items]
  );
  const { order, reorderPinned, unpin, unpinMany, restoreAll } =
    useWidgetOrder(BOARD_CONFIG.ai.orderKey, allIds, defaultPinned);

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
      ) : tool.id === "spaces" ? (
        <SpacesPreview />
      ) : tool.id === "hfchat" ? (
        <HfChatPanel />
      ) : (
        <p className="text-sm leading-6 text-white/70">{tool.blurb}</p>
      ),
  }));

  return (
    <ExpandingBoard
      cards={cards}
      sizesKey={BOARD_CONFIG.ai.sizesKey}
      pinnedIds={order.pinned}
      unpinnedIds={order.unpinned}
      onReorderPinned={reorderPinned}
      onUnpin={unpin}
      onUnpinMany={unpinMany}
      onRestoreAll={restoreAll}
    />
  );
}

function SpacesPreview() {
  const { favorites } = useFavoriteSpaces();
  if (favorites.length === 0) {
    return (
      <p className="text-sm leading-6 text-white/70">
        Star Spaces to pin them here, or open the Spaces tool to load your
        account Spaces.
      </p>
    );
  }
  return (
    <RowList>
      {favorites.slice(0, 3).map((space) => (
        <SpaceRow
          key={space.id}
          spaceId={space.id}
          title={space.title}
          meta={space.meta}
        />
      ))}
    </RowList>
  );
}
