import { AI_TOOLS } from "@/lib/ai-tools";
import { APPS, HOME_LIST_APPS } from "@/lib/apps";
import { SYSTEM_MONITORS } from "@/lib/system-monitors";

export type BoardId = "apps" | "ai" | "system";

export type BoardConfig = {
  orderKey: string;
  sizesKey: string;
  allIds: string[];
  defaultPinned: string[];
  labels: Record<string, string>;
};

const APP_IDS = APPS.map((app) => app.id);
const AI_IDS = AI_TOOLS.map((tool) => tool.id);
const SYSTEM_IDS = SYSTEM_MONITORS.map((monitor) => monitor.id);

export const BOARD_CONFIG: Record<BoardId, BoardConfig> = {
  apps: {
    orderKey: "hud-apps-widgets-v1",
    sizesKey: "hud-apps-widget-sizes-v1",
    allIds: APP_IDS,
    defaultPinned: HOME_LIST_APPS,
    labels: Object.fromEntries(APPS.map((app) => [app.id, app.label])),
  },
  ai: {
    orderKey: "hud-ai-widgets-v1",
    sizesKey: "hud-ai-widget-sizes-v1",
    allIds: AI_IDS,
    defaultPinned: AI_IDS.slice(0, 3),
    labels: Object.fromEntries(AI_TOOLS.map((tool) => [tool.id, tool.label])),
  },
  system: {
    orderKey: "hud-system-widgets-v1",
    sizesKey: "hud-system-widget-sizes-v1",
    allIds: SYSTEM_IDS,
    defaultPinned: ["cpu", "gpu", "ram", "disk", "network"],
    labels: Object.fromEntries(
      SYSTEM_MONITORS.map((monitor) => [monitor.id, monitor.label])
    ),
  },
};
