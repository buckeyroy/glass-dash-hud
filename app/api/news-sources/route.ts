import { NextResponse } from "next/server";
import { parseRssItems, type FeedItem } from "@/lib/rss";

export type NewsSource = {
  id: string;
  label: string;
  domain: string;
  feed: string;
};

const NEWS_SOURCES: NewsSource[] = [
  { id: "bbc", label: "BBC", domain: "bbc.co.uk", feed: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { id: "nhk", label: "NHK World", domain: "nhk.or.jp", feed: "https://www3.nhk.or.jp/nhkworld/en/news/list.xml" },
  { id: "aljazeera", label: "Al Jazeera", domain: "aljazeera.com", feed: "https://www.aljazeera.com/xml/rss/all.xml" },
  { id: "cnn", label: "CNN", domain: "cnn.com", feed: "http://rss.cnn.com/rss/edition.rss" },
  { id: "npr", label: "NPR", domain: "npr.org", feed: "https://feeds.npr.org/1001/rss.xml" },
  { id: "skynews", label: "Sky News", domain: "skynews.com", feed: "http://feeds.skynews.com/feeds/rss/home.xml" },
  { id: "dw", label: "DW", domain: "dw.com", feed: "https://rss.dw.com/rdf/rss-en-all" },
  { id: "wired", label: "Wired", domain: "wired.com", feed: "https://www.wired.com/feed/rss" },
  { id: "verge", label: "The Verge", domain: "theverge.com", feed: "https://www.theverge.com/rss/index.xml" },
  { id: "pcmag", label: "PCMag", domain: "pcmag.com", feed: "https://www.pcmag.com/news.rss" },
  { id: "pcgamer", label: "PC Gamer", domain: "pcgamer.com", feed: "https://www.pcgamer.com/rss/" },
  { id: "eastafrican", label: "The East African", domain: "theeastafrican.co.ke", feed: "https://www.theeastafrican.co.ke/rss.xml" },
];

export type NewsSourcesResponse = {
  items: FeedItem[];
  sources: { id: string; label: string; domain: string }[];
};

export async function GET() {
  const results = await Promise.all(
    NEWS_SOURCES.map(async (source) => {
      try {
        const res = await fetch(source.feed, {
          next: { revalidate: 180 },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return [] as FeedItem[];
        const xml = await res.text();
        return parseRssItems(xml, source.label, 5).map((item) => ({
          ...item,
          domain: item.domain || source.domain,
        }));
      } catch {
        return [] as FeedItem[];
      }
    })
  );

  const allItems = results
    .flat()
    .sort((a, b) => {
      // Stable sort: keep each source's top stories grouped by interleaving sources.
      // Fallback to source label then title for determinism.
      return a.source.localeCompare(b.source) || a.title.localeCompare(b.title);
    })
    .slice(0, 20);

  if (allItems.length === 0) {
    return NextResponse.json(
      { error: "No news feeds could be loaded right now." },
      { status: 502 }
    );
  }

  return NextResponse.json({
    items: allItems,
    sources: NEWS_SOURCES.map(({ id, label, domain }) => ({ id, label, domain })),
  });
}
