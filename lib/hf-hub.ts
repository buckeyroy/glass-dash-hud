export type HubCard = {
  id: string;
  title: string;
  meta: string;
  url: string;
};

export async function fetchHubJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { next: { revalidate: 180 } });
  if (!res.ok) {
    throw new Error(`Hub request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export function hubError(message: string, status = 502) {
  return Response.json({ error: message }, { status });
}
