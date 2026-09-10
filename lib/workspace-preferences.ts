import type { AiToolId, PanelId } from "@/lib/ai-tools";
import type { AppId } from "@/lib/apps";

export type WorkspacePreferences = {
  panel: PanelId;
  appView: AppId;
  aiView: AiToolId;
  sidebarCollapsed: boolean;
};

export const WORKSPACE_PREFERENCES_KEY = "apex-workspace-v1";

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  panel: "apps",
  appView: "home",
  aiView: "home",
  sidebarCollapsed: false,
};

const PANELS: readonly PanelId[] = ["apps", "ai", "browser"];
const APP_VIEWS: readonly AppId[] = [
  "home",
  "email",
  "gcloud",
  "dropbox",
  "whatsapp",
  "rss",
  "hackernews",
  "tasks",
];
const AI_VIEWS: readonly AiToolId[] = [
  "home",
  "huggingface",
  "webllm",
  "hfnews",
  "spaces",
  "tools",
  "tts",
];

function includes<T extends string>(
  values: readonly T[],
  value: unknown
): value is T {
  return typeof value === "string" && values.includes(value as T);
}

export function parseWorkspacePreferences(
  value: unknown
): WorkspacePreferences {
  if (!value || typeof value !== "object") {
    return DEFAULT_WORKSPACE_PREFERENCES;
  }

  const candidate = value as Partial<WorkspacePreferences>;
  return {
    panel: includes(PANELS, candidate.panel)
      ? candidate.panel
      : DEFAULT_WORKSPACE_PREFERENCES.panel,
    appView: includes(APP_VIEWS, candidate.appView)
      ? candidate.appView
      : DEFAULT_WORKSPACE_PREFERENCES.appView,
    aiView: includes(AI_VIEWS, candidate.aiView)
      ? candidate.aiView
      : DEFAULT_WORKSPACE_PREFERENCES.aiView,
    sidebarCollapsed:
      typeof candidate.sidebarCollapsed === "boolean"
        ? candidate.sidebarCollapsed
        : DEFAULT_WORKSPACE_PREFERENCES.sidebarCollapsed,
  };
}

export function readWorkspacePreferences(): WorkspacePreferences {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_PREFERENCES_KEY);
    if (!raw) return DEFAULT_WORKSPACE_PREFERENCES;
    return parseWorkspacePreferences(JSON.parse(raw) as unknown);
  } catch {
    return DEFAULT_WORKSPACE_PREFERENCES;
  }
}

export function persistWorkspacePreferences(
  preferences: WorkspacePreferences
) {
  window.localStorage.setItem(
    WORKSPACE_PREFERENCES_KEY,
    JSON.stringify(preferences)
  );
}
