import { assertNever } from "@/lib/types";

export type BrowserTarget = {
  kind: "url" | "search";
  href: string;
  display: string;
  query: string;
};

const QUICK_SEARCHES = [
  { id: "web", label: "Web", prefix: "" },
  { id: "wiki", label: "Wikipedia", prefix: "site:wikipedia.org " },
  { id: "hn", label: "Hacker News", prefix: "site:news.ycombinator.com " },
  { id: "hf", label: "Hugging Face", prefix: "site:huggingface.co " },
] as const;

export type QuickSearchId = (typeof QUICK_SEARCHES)[number]["id"];

export const QUICK_SEARCHES_LIST: {
  id: QuickSearchId;
  label: string;
}[] = QUICK_SEARCHES.map((item) => ({ id: item.id, label: item.label }));

export const BROWSER_BOOKMARKS = [
  { id: "ddg", label: "DuckDuckGo", href: "https://duckduckgo.com" },
  { id: "hn", label: "Hacker News", href: "https://news.ycombinator.com" },
  { id: "wiki", label: "Wikipedia", href: "https://wikipedia.org" },
  { id: "hf", label: "Hugging Face", href: "https://huggingface.co" },
  { id: "bbc", label: "BBC", href: "https://www.bbc.com/" },
  { id: "nhk", label: "NHK World", href: "https://www3.nhk.or.jp/nhkworld/" },
  { id: "aljazeera", label: "Al Jazeera", href: "https://www.aljazeera.com/cn" },
  { id: "cnn", label: "CNN", href: "https://www.cnn.com/" },
  { id: "npr", label: "NPR", href: "https://www.npr.org/" },
  { id: "skynews", label: "Sky News", href: "https://news.sky.com/" },
  { id: "dw", label: "DW", href: "https://www.dw.com/en/top-stories/s-9097" },
  { id: "wired", label: "Wired", href: "https://www.wired.com/" },
  { id: "eastafrican", label: "The East African", href: "https://www.theeastafrican.co.ke/" },
  { id: "verge", label: "The Verge", href: "https://www.theverge.com/tech" },
  { id: "pcmag", label: "PCMag", href: "https://www.pcmag.com/news" },
  { id: "pcgamer", label: "PC Gamer", href: "https://www.pcgamer.com" },
  { id: "pcbuilder", label: "PC Builder", href: "https://pcbuilder.net/" },
] as const;

function looksLikeUrl(value: string) {
  if (/^https?:\/\//i.test(value)) return true;
  if (/\s/.test(value)) return false;
  return /^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/i.test(value);
}

export function resolveAddress(
  raw: string,
  quick: QuickSearchId = "web"
): BrowserTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (looksLikeUrl(trimmed)) {
    const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return { kind: "url", href, display: href, query: trimmed };
  }

  const entry = QUICK_SEARCHES.find((item) => item.id === quick);
  const q = `${entry?.prefix ?? ""}${trimmed}`.trim();
  return {
    kind: "search",
    href: `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
    display: q,
    query: q,
  };
}

export function panelLabel(panel: "apps" | "ai" | "browser" | "system") {
  switch (panel) {
    case "apps":
      return "Apps panel";
    case "ai":
      return "AI tools panel";
    case "browser":
      return "Browser panel";
    case "system":
      return "System panel";
    default:
      return assertNever(panel);
  }
}
