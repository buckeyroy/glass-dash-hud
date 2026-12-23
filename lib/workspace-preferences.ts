import { readStoredValue, writeStoredValue } from "@/lib/storage";
import type { AiToolId, PanelId } from "@/lib/ai-tools";
import { APPS, type AppId } from "@/lib/apps";
import type { SystemView } from "@/lib/system-monitors";

export type WorkspacePreferences = {
  panel: PanelId;
  appView: AppId;
  aiView: AiToolId;
  systemView: SystemView;
  sidebarCollapsed: boolean;
};

export const WORKSPACE_PREFERENCES_KEY = "hud-workspace-v1";

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  panel: "apps",
  appView: "home",
  aiView: "home",
  systemView: "home",
  sidebarCollapsed: false,
};

const PANELS: readonly PanelId[] = ["apps", "ai", "system"];
const SYSTEM_VIEWS: readonly SystemView[] = [
  "home",
  "cpu",
  "gpu",
  "ram",
  "disk",
  "network",
  "processes",
  "uptime",
];
const APP_VIEWS: readonly AppId[] = ["home", ...APPS.map((app) => app.id)];
const AI_VIEWS: readonly AiToolId[] = [
  "home",
  "huggingface",
  "webllm",
  "hfnews",
  "spaces",
  "hfchat",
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
    systemView: includes(SYSTEM_VIEWS, candidate.systemView)
      ? candidate.systemView
      : DEFAULT_WORKSPACE_PREFERENCES.systemView,
    sidebarCollapsed:
      typeof candidate.sidebarCollapsed === "boolean"
        ? candidate.sidebarCollapsed
        : DEFAULT_WORKSPACE_PREFERENCES.sidebarCollapsed,
  };
}

export function readWorkspacePreferences(): WorkspacePreferences {
  const raw = readStoredValue(WORKSPACE_PREFERENCES_KEY);
  if (!raw) return DEFAULT_WORKSPACE_PREFERENCES;
  try {
    return parseWorkspacePreferences(JSON.parse(raw) as unknown);
  } catch {
    return DEFAULT_WORKSPACE_PREFERENCES;
  }
}

export function persistWorkspacePreferences(
  preferences: WorkspacePreferences
) {
  writeStoredValue(
    WORKSPACE_PREFERENCES_KEY,
    JSON.stringify(preferences)
  );
}
