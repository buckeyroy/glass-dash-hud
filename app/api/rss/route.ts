import { NextResponse } from "next/server";
import { parseRssItems } from "@/lib/rss";

const DEFAULT_FEED = "https://feeds.bbci.co.uk/news/world/rss.xml";

export async function GET() {
  try {
    const res = await fetch(DEFAULT_FEED, { next: { revalidate: 180 } });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not load the news feed." },
        { status: 502 }
      );
    }
    const xml = await res.text();
    const items = parseRssItems(xml, "BBC World", 8);
    if (items.length === 0) {
      return NextResponse.json(
        { error: "The news feed returned no stories." },
        { status: 502 }
      );
    }
    return NextResponse.json({ items, source: "BBC World" });
  } catch {
    return NextResponse.json(
      { error: "News RSS is unreachable right now." },
      { status: 502 }
    );
  }
}
