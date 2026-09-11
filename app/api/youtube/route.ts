import { NextResponse } from "next/server";
import {
  YOUTUBE_CHANNELS,
  channelFeedUrl,
  parseYouTubeFeed,
  type YouTubeVideo,
} from "@/lib/youtube";

export async function GET() {
  try {
    const results = await Promise.all(
      YOUTUBE_CHANNELS.map(async (channel) => {
        try {
          const res = await fetch(channelFeedUrl(channel.id), {
            next: { revalidate: 300 },
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) return [] as YouTubeVideo[];
          const xml = await res.text();
          return parseYouTubeFeed(xml, channel.name, 4);
        } catch {
          return [] as YouTubeVideo[];
        }
      })
    );

    const videos = results
      .flat()
      .sort(
        (a, b) =>
          new Date(b.published).getTime() - new Date(a.published).getTime()
      )
      .slice(0, 12);

    if (videos.length === 0) {
      return NextResponse.json(
        { error: "Could not load videos right now.", videos: [] },
        { status: 502 }
      );
    }

    return NextResponse.json({ videos });
  } catch {
    return NextResponse.json(
      { error: "YouTube is unreachable right now.", videos: [] },
      { status: 502 }
    );
  }
}
