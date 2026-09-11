"use client";

import type { AppId } from "@/lib/apps";
import { assertNever } from "@/lib/types";
import { HackerNewsApp, RssApp } from "@/components/apps/live-apps";
import {
  DropboxApp,
  EmailApp,
  GoogleCloudApp,
  WhatsAppApp,
} from "@/components/apps/integration-apps";
import { TasksApp } from "@/components/apps/tasks-app";
import { StreamingApp } from "@/components/apps/streaming-app";
import { YouTubeApp } from "@/components/apps/youtube-app";
import { PrimeShoppingApp } from "@/components/apps/shopping-app";

export function AppStage({ id }: { id: Exclude<AppId, "home"> }) {
  switch (id) {
    case "streaming":
      return <StreamingApp />;
    case "youtube":
      return <YouTubeApp />;
    case "primeshopping":
      return <PrimeShoppingApp />;
    case "email":
      return <EmailApp />;
    case "gcloud":
      return <GoogleCloudApp />;
    case "dropbox":
      return <DropboxApp />;
    case "whatsapp":
      return <WhatsAppApp />;
    case "rss":
      return <RssApp />;
    case "hackernews":
      return <HackerNewsApp />;
    case "tasks":
      return <TasksApp />;
    default:
      return assertNever(id);
  }
}
