"use client";

import { createElement, type ComponentType, type SVGProps } from "react";
import { useAppearance } from "@/hooks/use-appearance";
import {
  Activity,
  AppWindow,
  AudioLines,
  BookOpen,
  Bot,
  Box,
  CheckSquare,
  Clapperboard,
  Cloud,
  CloudSun,
  Cpu,
  Flame,
  Globe,
  HardDrive,
  Home,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  ListTree,
  Mail,
  MemoryStick,
  MessageCircle,
  MessageSquareText,
  MonitorCog,
  MessagesSquare,
  Newspaper,
  Package,
  PanelLeftClose,
  PlayCircle,
  PanelLeftOpen,
  Radio,
  Rss,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  SquareTerminal,
  Timer,
  Wifi,
  Wrench,
} from "lucide-react";
import type { IconSetId } from "@/lib/appearance";
import type { AiToolId, PanelId } from "@/lib/ai-tools";
import type { AppId } from "@/lib/apps";
import type { SystemView } from "@/lib/system-monitors";
import { assertNever } from "@/lib/types";

type IconCmp = ComponentType<
  SVGProps<SVGSVGElement> & { "data-dash-icon"?: boolean }
>;

export type DashIconName =
  | `app:${AppId}`
  | `ai:${AiToolId}`
  | `panel:${PanelId}`
  | `system:${SystemView}`
  | `browser:${string}`
  | "ui:collapse"
  | "ui:expand"
  | "ui:search";

const LINE: Record<string, IconCmp> = {
  "app:home": LayoutDashboard,
  "app:streaming": Clapperboard,
  "app:youtube": PlayCircle,
  "app:primeshopping": ShoppingCart,
  "app:email": Mail,
  "app:gcloud": Cloud,
  "app:dropbox": Box,
  "app:whatsapp": MessageCircle,
  "app:rss": Rss,
  "app:hackernews": Newspaper,
  "app:tasks": ListTodo,
  "ai:home": LayoutDashboard,
  "ai:huggingface": Sparkles,
  "ai:webllm": Bot,
  "ai:hfnews": Newspaper,
  "ai:spaces": AppWindow,
  "ai:hfchat": MessageSquareText,
  "ai:tools": Wrench,
  "ai:tts": AudioLines,
  "panel:apps": LayoutDashboard,
  "panel:ai": Sparkles,
  "panel:system": Activity,
  "system:home": Activity,
  "system:cpu": Cpu,
  "system:gpu": MonitorCog,
  "system:ram": MemoryStick,
  "system:disk": HardDrive,
  "system:network": Wifi,
  "system:processes": ListTree,
  "system:uptime": Timer,
  "browser:home": LayoutDashboard,
  "browser:ddg": Search,
  "browser:hn": Newspaper,
  "browser:wiki": Globe,
  "browser:hf": Sparkles,
  "ui:collapse": PanelLeftClose,
  "ui:expand": PanelLeftOpen,
  "ui:search": Search,
};

const GLYPH: Record<string, IconCmp> = {
  "app:home": Home,
  "app:streaming": Clapperboard,
  "app:youtube": PlayCircle,
  "app:primeshopping": ShoppingBag,
  "app:email": Inbox,
  "app:gcloud": CloudSun,
  "app:dropbox": Package,
  "app:whatsapp": MessagesSquare,
  "app:rss": Radio,
  "app:hackernews": Flame,
  "app:tasks": CheckSquare,
  "ai:home": Home,
  "ai:huggingface": Sparkles,
  "ai:webllm": SquareTerminal,
  "ai:hfnews": BookOpen,
  "ai:spaces": LayoutGrid,
  "ai:hfchat": MessageSquareText,
  "ai:tools": Wrench,
  "ai:tts": AudioLines,
  "panel:apps": LayoutGrid,
  "panel:ai": Bot,
  "panel:system": Activity,
  "system:home": Activity,
  "system:cpu": Cpu,
  "system:gpu": MonitorCog,
  "system:ram": MemoryStick,
  "system:disk": HardDrive,
  "system:network": Wifi,
  "system:processes": ListTree,
  "system:uptime": Timer,
  "browser:home": Home,
  "browser:ddg": Search,
  "browser:hn": Flame,
  "browser:wiki": BookOpen,
  "browser:hf": Sparkles,
  "ui:collapse": PanelLeftClose,
  "ui:expand": PanelLeftOpen,
  "ui:search": Search,
};

const WEIGHT_SCALE = {
  thin: 0.82,
  regular: 1,
  bold: 1.45,
} as const;

function resolveIcon(name: DashIconName, set: IconSetId): IconCmp {
  if (set === "glyph") return GLYPH[name] ?? LINE[name] ?? Globe;
  return LINE[name] ?? GLYPH[name] ?? Globe;
}

export function DashIcon({
  name,
  iconSet,
  className,
}: {
  name: DashIconName;
  iconSet?: IconSetId;
  className?: string;
}) {
  const { appearance } = useAppearance();
  const set = iconSet ?? appearance.iconSet;
  const icon = resolveIcon(name, set);
  const weight =
    iconSet === undefined ? WEIGHT_SCALE[appearance.iconWeight] : 1;

  const render = (props: Record<string, unknown>) =>
    createElement(
      icon,
      {
        ...props,
        "data-dash-icon": "true",
      } as unknown as SVGProps<SVGSVGElement>
    );

  switch (set) {
    case "line":
      return render({ className, strokeWidth: 1.75 * weight });
    case "filled":
      return render({
        className,
        strokeWidth: 1.5 * weight,
        fill: "currentColor",
      });
    case "duotone":
      return (
        <span className="relative inline-flex h-[1em] w-[1em] items-center justify-center">
          {render({
            className: `${className ?? ""} absolute inset-0 opacity-35`,
            strokeWidth: 0,
            fill: "currentColor",
          })}
          {render({
            className: `relative ${className ?? ""}`,
            strokeWidth: 1.8 * weight,
          })}
        </span>
      );
    case "glyph":
      return render({ className, strokeWidth: 2.1 * weight });
    default:
      return assertNever(set);
  }
}

export function dashAppIcon(id: string): DashIconName {
  return `app:${id}` as DashIconName;
}

export function dashAiIcon(id: string): DashIconName {
  return `ai:${id}` as DashIconName;
}

export function dashPanelIcon(id: PanelId): DashIconName {
  return `panel:${id}`;
}

export function dashBrowserIcon(id: string): DashIconName {
  return `browser:${id}`;
}

export function dashSystemIcon(id: string): DashIconName {
  return `system:${id}` as DashIconName;
}
