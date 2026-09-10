"use client";

import { Badge } from "@/components/ui/badge";
import type { WidgetType } from "@/lib/types";
import { assertNever } from "@/lib/types";

const EMAIL = [
  { from: "Design team", subject: "Q3 board review", meta: "9:41 AM" },
  { from: "Sarah Chen", subject: "Figma comments", meta: "10:15 AM" },
  { from: "Stripe", subject: "Invoice #2841", meta: "11:02 AM" },
];

const CHATS = [
  { from: "Product squad", body: "Launch plan looks solid", meta: "2m" },
  { from: "Liam Park", body: "Can you review the PR?", meta: "12m" },
  { from: "Emma Wilson", body: "Shared 3 files", meta: "1h" },
];

const TASKS = [
  { title: "Update onboarding flow", status: "In progress", due: "2pm" },
  { title: "Draft release notes", status: "Pending", due: "5pm" },
  { title: "Fix navigation bug", status: "Done", due: "Yesterday" },
];

function statusVariant(status: string) {
  switch (status) {
    case "Done":
      return "bg-emerald-400/20 text-emerald-200 border-emerald-300/20";
    case "In progress":
      return "bg-cyan-400/20 text-cyan-100 border-cyan-300/20";
    default:
      return "bg-white/10 text-white/80 border-white/15";
  }
}

export function CommsWidgetBody({ type }: { type: WidgetType }) {
  switch (type) {
    case "email":
      return (
        <ul className="space-y-2">
          {EMAIL.map((row) => (
            <li key={row.subject} className="glass-subtle rounded-xl p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{row.from}</span>
                <span className="text-xs text-white/70">{row.meta}</span>
              </div>
              <p className="mt-0.5 text-xs text-white/70">{row.subject}</p>
            </li>
          ))}
        </ul>
      );
    case "chat":
      return (
        <ul className="space-y-2">
          {CHATS.map((row) => (
            <li key={row.from} className="glass-subtle rounded-xl p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{row.from}</span>
                <span className="text-xs text-white/70">{row.meta}</span>
              </div>
              <p className="mt-0.5 text-xs text-white/70">{row.body}</p>
            </li>
          ))}
        </ul>
      );
    case "tasks":
      return (
        <ul className="space-y-2">
          {TASKS.map((row) => (
            <li key={row.title} className="glass-subtle rounded-xl p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{row.title}</span>
                <Badge
                  variant="outline"
                  className={statusVariant(row.status)}
                >
                  {row.status}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-white/70">Due {row.due}</p>
            </li>
          ))}
        </ul>
      );
    case "cpu":
    case "ram":
    case "disk":
    case "network":
    case "processes":
    case "activity":
    case "uptime":
      return null;
    default:
      return assertNever(type);
  }
}
