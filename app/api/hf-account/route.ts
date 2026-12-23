import { NextRequest } from "next/server";
import { resolveHfToken } from "@/lib/hf-auth";

type WhoAmI = {
  name?: string;
  fullname?: string;
  avatarUrl?: string;
  orgs?: Array<{ name?: string } | string>;
};

export async function GET(request: NextRequest) {
  const { token, source } = resolveHfToken(request);
  if (!token) {
    return Response.json({ connected: false, source: null });
  }

  try {
    const res = await fetch("https://huggingface.co/api/whoami-v2", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (res.status === 401 || res.status === 403) {
      if (source === "env") {
        return Response.json({
          connected: false,
          source: null,
          error:
            "The HF_TOKEN configured on this machine was rejected by Hugging Face. Enter a valid token below.",
        });
      }
      return Response.json(
        {
          error:
            "Hugging Face rejected that token. Check that it is valid and has read access.",
        },
        { status: 401 }
      );
    }

    if (!res.ok) {
      return Response.json(
        { error: `Hugging Face account lookup failed (${res.status}).` },
        { status: 502 }
      );
    }

    const me = (await res.json()) as WhoAmI;
    const orgs = (me.orgs ?? [])
      .map((org) => (typeof org === "string" ? org : org.name))
      .filter((name): name is string => Boolean(name));

    return Response.json({
      connected: true,
      source,
      user: {
        name: me.name ?? "unknown",
        fullname: me.fullname ?? "",
        avatarUrl: me.avatarUrl ?? "",
        orgs,
      },
    });
  } catch {
    return Response.json(
      { error: "Could not reach Hugging Face to verify the token." },
      { status: 502 }
    );
  }
}
