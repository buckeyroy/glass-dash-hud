import { fetchHubJson, hubError } from "@/lib/hf-hub";

type DailyPaper = {
  paper?: {
    id?: string;
    title?: string;
    summary?: string;
  };
};

export async function GET() {
  try {
    const papers = await fetchHubJson<DailyPaper[]>(
      "https://huggingface.co/api/daily_papers"
    );
    const items = papers.slice(0, 8).flatMap((entry) => {
      const id = entry.paper?.id;
      const title = entry.paper?.title;
      if (!id || !title) return [];
      return [
        {
          id,
          title,
          meta: entry.paper?.summary
            ? entry.paper.summary.slice(0, 140)
            : `arXiv ${id}`,
          url: `https://huggingface.co/papers/${id}`,
        },
      ];
    });
    if (items.length === 0) {
      return hubError("No daily papers returned.");
    }
    return Response.json({ items });
  } catch {
    return hubError("Hugging Face papers are unreachable.");
  }
}
