export type AppId =
  | "home"
  | "email"
  | "gcloud"
  | "dropbox"
  | "whatsapp"
  | "huggingface"
  | "rss"
  | "hackernews";

export type AppMeta = {
  id: Exclude<AppId, "home">;
  label: string;
  blurb: string;
};

export const APPS: AppMeta[] = [
  { id: "email", label: "Email", blurb: "Inbox · mock until IMAP/OAuth" },
  { id: "gcloud", label: "Google Cloud", blurb: "Projects · connect later" },
  { id: "dropbox", label: "Dropbox", blurb: "Files · connect later" },
  { id: "whatsapp", label: "WhatsApp", blurb: "Chats · connect later" },
  { id: "huggingface", label: "Hugging Face", blurb: "Live Hub browser" },
  { id: "rss", label: "News RSS", blurb: "BBC World feed" },
  { id: "hackernews", label: "Hacker News", blurb: "Top stories" },
];

export function isAppId(value: string): value is AppId {
  return (
    value === "home" ||
    APPS.some((app) => app.id === value)
  );
}
