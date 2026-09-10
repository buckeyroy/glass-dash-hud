import { fetchHubJson, hubError, type HubCard } from "@/lib/hf-hub";

type Model = {
  id: string;
  likes?: number;
  pipeline_tag?: string;
};

export async function GET() {
  try {
    const models = await fetchHubJson<Model[]>(
      "https://huggingface.co/api/models?pipeline_tag=text-to-speech&sort=likes&direction=-1&limit=8"
    );
    const items: HubCard[] = models.map((model) => ({
      id: model.id,
      title: model.id,
      meta: `${model.pipeline_tag ?? "tts"} · ${model.likes ?? 0} likes`,
      url: `https://huggingface.co/${model.id}`,
    }));
    return Response.json({ items });
  } catch {
    return hubError("TTS models are unreachable.");
  }
}
