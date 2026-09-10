import { BROWSER_BOOKMARKS } from "@/lib/browser";

export type NewsSource = {
  id: string;
  label: string;
  domain: string;
  feed: string;
};

type Bookmark = { id: string; label: string; href: string };

const FEED_URLS: Record<string, string> = {
  bbc: "https://feeds.bbci.co.uk/news/world/rss.xml",
  nhk: "https://www3.nhk.or.jp/nhkworld/en/news/list.xml",
  aljazeera: "https://www.aljazeera.com/xml/rss/all.xml",
  cnn: "http://rss.cnn.com/rss/edition.rss",
  npr: "https://feeds.npr.org/1001/rss.xml",
  skynews: "http://feeds.skynews.com/feeds/rss/home.xml",
  dw: "https://rss.dw.com/rdf/rss-en-all",
  wired: "https://www.wired.com/feed/rss",
  verge: "https://www.theverge.com/rss/index.xml",
  pcmag: "https://www.pcmag.com/news.rss",
  pcgamer: "https://www.pcgamer.com/rss/",
  eastafrican: "https://www.theeastafrican.co.ke/rss.xml",
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export const NEWS_SOURCES: NewsSource[] = (BROWSER_BOOKMARKS as readonly Bookmark[])
  .filter((bookmark) => FEED_URLS[bookmark.id])
  .map((bookmark) => ({
    id: bookmark.id,
    label: bookmark.label,
    domain: extractDomain(bookmark.href) || extractDomain(FEED_URLS[bookmark.id]),
    feed: FEED_URLS[bookmark.id],
  }));

export const DEFAULT_ACTIVE_SOURCE_IDS = ["bbc", "cnn", "npr", "aljazeera", "verge"];
