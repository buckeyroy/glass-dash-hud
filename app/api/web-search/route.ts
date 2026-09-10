import { NextResponse } from "next/server";

type SearchHit = {
  title: string;
  href: string;
  snippet: string;
};

function decodeDuckLink(href: string) {
  try {
    const url = new URL(href, "https://html.duckduckgo.com");
    const uddg = url.searchParams.get("uddg");
    if (uddg) return uddg;
    return url.href;
  } catch {
    return href;
  }
}

function parseDuckHtml(html: string): SearchHit[] {
  const hits: SearchHit[] = [];
  const linkRe =
    /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let match = linkRe.exec(html);
  while (match && hits.length < 8) {
    const after = html.slice(match.index, match.index + 1200);
    const snippetMatch = after.match(
      /class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|td|span)>/
    );
    const title = match[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const snippet = (snippetMatch?.[1] ?? "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    let href = decodeDuckLink(match[1].replace(/&amp;/g, "&"));
    try {
      href = decodeURIComponent(href);
    } catch {
      // keep encoded href
    }
    if (title && href.startsWith("http")) {
      hits.push({ title, href, snippet });
    }
    match = linkRe.exec(html);
  }
  return hits;
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) {
    return NextResponse.json({ error: "Type something to search." }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; ApexDashboard/1.0; +https://localhost)",
        },
        next: { revalidate: 120 },
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: "Search is unavailable right now." },
        { status: 502 }
      );
    }
    const html = await res.text();
    const results = parseDuckHtml(html);
    if (results.length === 0) {
      return NextResponse.json({
        query,
        results: [],
        note: "No results came back. Try another phrase or open the web page.",
      });
    }
    return NextResponse.json({ query, results });
  } catch {
    return NextResponse.json(
      { error: "Search could not reach the web." },
      { status: 502 }
    );
  }
}
