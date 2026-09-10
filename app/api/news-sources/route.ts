import { NextResponse } from "next/server";
import { parseRssItems, type FeedItem } from "@/lib/rss";
import { NEWS_SOURCES, type NewsSource } from "@/lib/news-sources";

export type NewsSourcesResponse = {
  items: FeedItem[];
  sources: { id: string; label: string; domain: string }[];
};

function interleave(items: FeedItem[], max = 20): FeedItem[] {
  const bySource = new Map<string, FeedItem[]>();
  for (const item of items) {
    const list = bySource.get(item.source) ?? [];
    list.push(item);
    bySource.set(item.source, list);
  }

  const result: FeedItem[] = [];
  const queues = Array.from(bySource.values());
  let round = 0;
  while (result.length < max) {
    let added = false;
    for (const queue of queues) {
      if (queue[round]) {
        result.push(queue[round]);
        added = true;
        if (result.length >= max) break;
      }
    }
    if (!added) break;
    round++;
  }
  return result;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requested = searchParams.get("sources");
  const validIds = new Set(NEWS_SOURCES.map((s) => s.id));

  let sources: NewsSource[];
  if (requested) {
    const ids = requested
      .split(",")
      .map((id) => id.trim())
      .filter((id) => validIds.has(id));
    sources = NEWS_SOURCES.filter((source) => ids.includes(source.id));
  } else {
    sources = NEWS_SOURCES;
  }

  if (sources.length === 0) {
    return NextResponse.json({
      items: [],
      sources: NEWS_SOURCES.map(({ id, label, domain }) => ({ id, label, domain })),
    });
  }

  const results = await Promise.all(
    sources.map(async (source) => {
      try {
        const res = await fetch(source.feed, {
          next: { revalidate: 180 },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return [] as FeedItem[];
        const xml = await res.text();
        return parseRssItems(xml, source.label, 8).map((item) => ({
          ...item,
          domain: item.domain || source.domain,
        }));
      } catch {
        return [] as FeedItem[];
      }
    })
  );

  const allItems = results.flat();
  const items = interleave(allItems, 20);

  return NextResponse.json({
    items,
    sources: NEWS_SOURCES.map(({ id, label, domain }) => ({ id, label, domain })),
  });
}
