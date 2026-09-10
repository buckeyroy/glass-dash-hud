import { NextRequest, NextResponse } from "next/server";

type HubModel = {
  id: string;
  likes?: number;
  pipeline_tag?: string;
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const url = query
    ? `https://huggingface.co/api/models?search=${encodeURIComponent(query)}&limit=8`
    : "https://huggingface.co/api/models?sort=likes&direction=-1&limit=8";

  try {
    const res = await fetch(url, { next: { revalidate: 120 } });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not reach Hugging Face Hub." },
        { status: 502 }
      );
    }
    const models = (await res.json()) as HubModel[];
    return NextResponse.json({
      query,
      models: models.map((model) => ({
        id: model.id,
        likes: model.likes ?? 0,
        pipeline: model.pipeline_tag ?? "model",
        url: `https://huggingface.co/${model.id}`,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Hugging Face Hub is unreachable right now." },
      { status: 502 }
    );
  }
}
