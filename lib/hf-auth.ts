import { readHuggingFaceConfig } from "@/lib/integrations";

export type HfTokenSource = "client" | "env";

export type ResolvedHfToken = {
  token: string | null;
  source: HfTokenSource | null;
};

export function resolveHfToken(request: Request): ResolvedHfToken {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const clientToken = match?.[1]?.trim();
  if (clientToken) {
    return { token: clientToken, source: "client" };
  }
  const config = readHuggingFaceConfig();
  if (config) {
    return { token: config.token, source: "env" };
  }
  return { token: null, source: null };
}
