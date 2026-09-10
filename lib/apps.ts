export type AppId =
  | "home"
  | "email"
  | "gcloud"
  | "dropbox"
  | "whatsapp"
  | "rss"
  | "hackernews";

export type AppMeta = {
  id: Exclude<AppId, "home">;
  label: string;
  blurb: string;
};

export const APPS: AppMeta[] = [
  { id: "email", label: "Email", blurb: "Incoming mail" },
  { id: "hackernews", label: "Hacker News", blurb: "Top 5 stories" },
  { id: "rss", label: "News RSS", blurb: "BBC World headlines" },
  { id: "gcloud", label: "Google Cloud", blurb: "Projects · connect later" },
  { id: "dropbox", label: "Dropbox", blurb: "Files · connect later" },
  { id: "whatsapp", label: "WhatsApp", blurb: "Chats · connect later" },
];

export const HOME_LIST_APPS: AppId[] = ["email", "hackernews", "rss"];
