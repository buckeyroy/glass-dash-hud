export type FeedItem = {
  title: string;
  link: string;
  source: string;
  domain: string;
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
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

function tag(block: string, name: string) {
  const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return match ? decode(match[1]) : "";
}

export function parseRssItems(xml: string, source: string, limit = 8): FeedItem[] {
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  return items.slice(0, limit).flatMap((block) => {
    const title = tag(block, "title");
    const link = tag(block, "link");
    if (!title || !link) return [];
    const domain = extractDomain(link) || extractDomain(source) || source;
    return [{ title, link, source, domain }];
  });
}
