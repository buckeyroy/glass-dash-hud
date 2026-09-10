import { NextRequest } from "next/server";
import { fetchHubJson, hubError, type HubCard } from "@/lib/hf-hub";

type Space = {
  id: string;
  likes?: number;
  sdk?: string;
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const url = query
    ? `https://huggingface.co/api/spaces?search=${encodeURIComponent(query)}&limit=8`
    : "https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=8";

  try {
    const spaces = await fetchHubJson<Space[]>(url);
    const items: HubCard[] = spaces.map((space) => ({
      id: space.id,
      title: space.id,
      meta: `${space.sdk ?? "space"} · ${space.likes ?? 0} likes`,
      url: `https://huggingface.co/spaces/${space.id}`,
    }));
    return Response.json({ items, query });
  } catch {
    return hubError("Hugging Face Spaces are unreachable.");
  }
}
