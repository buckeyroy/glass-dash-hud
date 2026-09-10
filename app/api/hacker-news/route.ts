import { NextResponse } from "next/server";

type Story = {
  id: number;
  title: string;
  url: string;
  score: number;
  by: string;
};

export async function GET() {
  try {
    const idsRes = await fetch(
      "https://hacker-news.firebaseio.com/v0/topstories.json",
      { next: { revalidate: 120 } }
    );
    if (!idsRes.ok) {
      return NextResponse.json(
        { error: "Could not load Hacker News IDs." },
        { status: 502 }
      );
    }
    const ids = (await idsRes.json()) as number[];
    const top = ids.slice(0, 8);
    const stories = (
      await Promise.all(
        top.map(async (id) => {
          const res = await fetch(
            `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
            { next: { revalidate: 120 } }
          );
          if (!res.ok) return null;
          const item = (await res.json()) as {
            id: number;
            title?: string;
            url?: string;
            score?: number;
            by?: string;
          };
          if (!item?.title) return null;
          const story: Story = {
            id: item.id,
            title: item.title,
            url: item.url ?? `https://news.ycombinator.com/item?id=${item.id}`,
            score: item.score ?? 0,
            by: item.by ?? "unknown",
          };
          return story;
        })
      )
    ).filter((story): story is Story => story !== null);

    return NextResponse.json({ stories });
  } catch {
    return NextResponse.json(
      { error: "Hacker News is unreachable right now." },
      { status: 502 }
    );
  }
}
