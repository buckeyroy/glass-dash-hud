import { NextRequest } from "next/server";
import { resolveHfToken } from "@/lib/hf-auth";
import { fetchHubJson, hubError, type HubCard } from "@/lib/hf-hub";

type Space = {
  id: string;
  likes?: number;
  sdk?: string;
  private?: boolean;
};

type WhoAmI = {
  name?: string;
  orgs?: Array<{ name?: string } | string>;
};

const SPACE_ID_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function toCard(space: Space): HubCard {
  return {
    id: space.id,
    title: space.id,
    meta: `${space.private ? "private · " : ""}${space.sdk ?? "space"} · ${space.likes ?? 0} likes`,
    url: `https://huggingface.co/spaces/${space.id}`,
  };
}

async function fetchSpaces(
  url: string,
  token: string | null
): Promise<Space[]> {
  if (!token) return fetchHubJson<Space[]>(url);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Hub request failed (${res.status})`);
  }
  return (await res.json()) as Space[];
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const id = params.get("id")?.trim() ?? "";
  const query = params.get("q")?.trim() ?? "";
  const mine = params.get("mine") === "1";
  const { token } = resolveHfToken(request);

  try {
    if (id) {
      if (!SPACE_ID_PATTERN.test(id)) {
        return hubError("Enter a Space as owner/name.", 400);
      }
      const path = id
        .split("/")
        .map(encodeURIComponent)
        .join("/");
      const space = await fetchHubJson<Space>(
        `https://huggingface.co/api/spaces/${path}`
      );
      return Response.json({ items: [toCard(space)], query: "" });
    }

    if (mine) {
      if (!token) {
        return hubError(
          "Add a Hugging Face token to load your Spaces.",
          401
        );
      }
      const meRes = await fetch("https://huggingface.co/api/whoami-v2", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (meRes.status === 401 || meRes.status === 403) {
        return hubError(
          "Hugging Face rejected that token. Check that it is valid and has read access.",
          401
        );
      }
      if (!meRes.ok) {
        return hubError("Could not look up your Hugging Face account.", 502);
      }
      const me = (await meRes.json()) as WhoAmI;
      const username = me.name?.trim();
      if (!username) {
        return hubError(
          "Hugging Face did not return an account name for that token.",
          502
        );
      }
      const orgs = (me.orgs ?? [])
        .map((org) => (typeof org === "string" ? org : org.name))
        .filter((name): name is string => Boolean(name))
        .slice(0, 8);
      const urls = [
        `https://huggingface.co/api/spaces?author=${encodeURIComponent(username)}&limit=50&full=true`,
        ...orgs.map(
          (org) =>
            `https://huggingface.co/api/spaces?author=${encodeURIComponent(org)}&limit=24&full=true`
        ),
      ];
      const results = await Promise.allSettled(
        urls.map((url) => fetchSpaces(url, token))
      );
      const fulfilled = results.flatMap((result) =>
        result.status === "fulfilled" ? result.value : []
      );
      if (!results.some((result) => result.status === "fulfilled")) {
        return hubError("Could not load your Hugging Face Spaces.", 502);
      }
      const seen = new Set<string>();
      const spaces: Space[] = [];
      for (const space of fulfilled) {
        if (!SPACE_ID_PATTERN.test(space.id) || seen.has(space.id)) continue;
        seen.add(space.id);
        spaces.push(space);
      }
      return Response.json({ items: spaces.map(toCard), query: username });
    }

    const url = query
      ? `https://huggingface.co/api/spaces?search=${encodeURIComponent(query)}&limit=8`
      : "https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=8";

    const spaces = await fetchHubJson<Space[]>(url);
    return Response.json({ items: spaces.map(toCard), query });
  } catch {
    if (id) return hubError("Space not found.", 404);
    if (mine) return hubError("Could not load your Hugging Face Spaces.");
    return hubError("Hugging Face Spaces are unreachable.");
  }
}
