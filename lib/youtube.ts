export type YouTubeVideo = {
  id: string;
  title: string;
  channel: string;
  url: string;
  thumbnail: string;
  published: string;
};

export type YouTubeChannel = {
  id: string;
  name: string;
};

/**
 * A small curated set of well-known channels with stable channel IDs.
 * YouTube exposes a public Atom feed per channel, no API key required:
 *   https://www.youtube.com/feeds/videos.xml?channel_id=<ID>
 */
export const YOUTUBE_CHANNELS: YouTubeChannel[] = [
  { id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" },
  { id: "UCX6OQ3DkcsbYNE6H8uQQuVA", name: "MrBeast" },
  { id: "UCLA_DiR1FfKNvjuUpBHmylQ", name: "NASA" },
  { id: "UCAuUUnT6oDeKwE6v1NGQxug", name: "TED" },
  { id: "UCsXVk37bltHxD1rDPwtNM8Q", name: "Kurzgesagt" },
  { id: "UC_x5XG1OV2P6uZZ5FSM9Ttw", name: "Google for Developers" },
];

export function channelFeedUrl(channelId: string): string {
  return `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(
    channelId
  )}`;
}

function decode(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function tagText(block: string, name: string): string {
  const match = block.match(
    new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i")
  );
  return match ? decode(match[1]) : "";
}

/** Parse a YouTube channel Atom feed into video entries. */
export function parseYouTubeFeed(
  xml: string,
  fallbackChannel: string,
  limit = 6
): YouTubeVideo[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
  return entries.slice(0, limit).flatMap((block) => {
    const videoId = tagText(block, "yt:videoId");
    const title = tagText(block, "title");
    if (!videoId || !title) return [];
    const channel = tagText(block, "name") || fallbackChannel;
    const published = tagText(block, "published");
    return [
      {
        id: videoId,
        title,
        channel,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
        published,
      },
    ];
  });
}
