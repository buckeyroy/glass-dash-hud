"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppShell, RowList, StatusLine } from "@/components/apps/shared";
import { useTasks } from "@/hooks/use-tasks";
import { reportWidgetCount } from "@/components/widget-counts";

export function TasksList({ limit }: { limit?: number }) {
  const { tasks, pending, toggle, remove } = useTasks();
  const visible = limit !== undefined ? tasks.slice(0, limit) : tasks;

  useEffect(() => {
    reportWidgetCount("tasks", pending);
  }, [pending]);

  return (
    <>
      {tasks.length === 0 ? (
        <StatusLine>No tasks yet. Add one in the full Tasks view.</StatusLine>
      ) : null}
      {visible.length ? (
        <RowList>
          {visible.map((task) => (
            <li
              key={task.id}
              className={`glass-subtle flex items-start gap-3 rounded-2xl px-4 py-3.5 transition ${
                task.done ? "opacity-55" : ""
              }`}
            >
              <button
                type="button"
                aria-label={task.done ? "Mark pending" : "Mark done"}
                title={task.done ? "Mark pending" : "Mark done"}
                onClick={() => toggle(task.id)}
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                  task.done
                    ? "border-emerald-400 bg-emerald-400 text-emerald-950"
                    : "border-white/25 hover:border-emerald-300"
                }`}
              >
                {task.done ? <Check className="h-3.5 w-3.5" /> : null}
              </button>
              <span
                className={`min-w-0 flex-1 text-base leading-snug ${
                  task.done ? "line-through text-white/50" : "text-white"
                }`}
              >
                {task.text}
              </span>
              <button
                type="button"
                aria-label="Delete task"
                title="Delete task"
                onClick={() => remove(task.id)}
                className="shrink-0 text-white/35 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </RowList>
      ) : null}
    </>
  );
}

export function TasksApp() {
  const { tasks, pending, add } = useTasks();
  const [draft, setDraft] = useState("");

  return (
    <AppShell
      title="Tasks"
      meta={`${pending} pending · ${tasks.length - pending} done`}
    >
      <form
        className="mb-5 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!draft.trim()) return;
          add(draft);
          setDraft("");
        }}
      >
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add a task"
          className="h-11 flex-1 rounded-full border-white/10 bg-white/5 px-4 text-sm text-white placeholder:text-white/55 focus-visible:ring-emerald-400/30"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="liquid-btn flex h-11 w-11 items-center justify-center rounded-full bg-emerald-400 text-emerald-950 transition hover:bg-emerald-300 disabled:opacity-40"
        >
          <Plus className="h-5 w-5" />
        </button>
      </form>
      <TasksList />
    </AppShell>
  );
}
