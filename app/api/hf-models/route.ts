import { NextRequest } from "next/server";
import { getHfRouterModels } from "@/lib/hf-router-models";

export async function GET(request: NextRequest) {
  const force = request.nextUrl.searchParams.get("refresh") === "1";

  try {
    const payload = await getHfRouterModels({ force });
    return Response.json(payload, {
      headers: {
        "Cache-Control": force
          ? "no-store"
          : "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch {
    return Response.json(
      {
        error:
          "Could not load the live Hugging Face model list. Try refreshing in a moment.",
      },
      { status: 502 }
    );
  }
}
