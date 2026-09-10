import { fetchHubJson, hubError, type HubCard } from "@/lib/hf-hub";

type Model = {
  id: string;
  likes?: number;
  library_name?: string;
  tags?: string[];
};

function isBrowserModel(model: Model) {
  const tags = model.tags ?? [];
  return (
    model.library_name === "transformers.js" ||
    tags.includes("transformers.js") ||
    tags.includes("onnx")
  );
}

export async function GET() {
  try {
    const models = await fetchHubJson<Model[]>(
      "https://huggingface.co/api/models?library=transformers.js&pipeline_tag=text-generation&sort=likes&direction=-1&limit=24"
    );
    const items: HubCard[] = models
      .filter(isBrowserModel)
      .slice(0, 8)
      .map((model) => ({
      id: model.id,
      title: model.id,
      meta: `${model.library_name ?? "transformers.js"} · ${model.likes ?? 0} likes`,
      url: `https://huggingface.co/${model.id}`,
    }));
    return Response.json({ items });
  } catch {
    return hubError("Web LLM models are unreachable.");
  }
}
