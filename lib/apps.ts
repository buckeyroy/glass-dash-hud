export type AppId =
  | "home"
  | "streaming"
  | "youtube"
  | "primeshopping"
  | "email"
  | "gcloud"
  | "dropbox"
  | "whatsapp"
  | "rss"
  | "hackernews"
  | "tasks";

export type AppMeta = {
  id: Exclude<AppId, "home">;
  label: string;
  blurb: string;
};

export const APPS: AppMeta[] = [
  {
    id: "streaming",
    label: "Streaming",
    blurb: "Netflix, Prime Video, HBO Max, YouTube",
  },
  { id: "youtube", label: "YouTube", blurb: "Latest from top channels" },
  {
    id: "primeshopping",
    label: "Prime Shopping",
    blurb: "Amazon deals & quick shop",
  },
  { id: "email", label: "Email", blurb: "Incoming mail" },
  { id: "hackernews", label: "Hacker News", blurb: "Top 5 stories" },
  { id: "rss", label: "News RSS", blurb: "World headlines from multiple sources" },
  { id: "tasks", label: "Tasks", blurb: "Local to-do list" },
  { id: "gcloud", label: "Google Cloud", blurb: "GCP projects" },
  { id: "dropbox", label: "Dropbox", blurb: "Files in root folder" },
  { id: "whatsapp", label: "WhatsApp", blurb: "Recent chats" },
];

export const HOME_LIST_APPS: AppId[] = [
  "streaming",
  "youtube",
  "hackernews",
  "rss",
];
