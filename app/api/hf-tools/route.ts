import { fetchHubJson, hubError, type HubCard } from "@/lib/hf-hub";

type Space = {
  id: string;
  likes?: number;
  sdk?: string;
  tags?: string[];
};

export async function GET() {
  try {
    const spaces = await fetchHubJson<Space[]>(
      "https://huggingface.co/api/spaces?search=mcp&sort=likes&direction=-1&limit=8"
    );
    const items: HubCard[] = spaces.map((space) => ({
      id: space.id,
      title: space.id,
      meta: `${space.sdk ?? "tool"} · ${space.likes ?? 0} likes`,
      url: `https://huggingface.co/spaces/${space.id}`,
    }));
    return Response.json({ items });
  } catch {
    return hubError("Hugging Face tools are unreachable.");
  }
}
