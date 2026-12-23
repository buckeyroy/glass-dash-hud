"use client";

import {
  createPersistentStore,
  usePersistentStore,
} from "@/lib/persistent-store";

export type Task = {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
};

const TASKS_KEY = "hud-tasks-v1";
const EMPTY_TASKS: Task[] = [];

function parseTasks(raw: string | null): Task[] {
  if (!raw) return EMPTY_TASKS;
  try {
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed)) return EMPTY_TASKS;
    return parsed.filter(
      (item): item is Task =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Task).id === "string" &&
        typeof (item as Task).text === "string" &&
        typeof (item as Task).done === "boolean"
    );
  } catch {
    return EMPTY_TASKS;
  }
}

function areTasksEqual(a: Task[], b: Task[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (task, i) =>
      task.id === b[i].id &&
      task.text === b[i].text &&
      task.done === b[i].done &&
      task.createdAt === b[i].createdAt
  );
}

const store = createPersistentStore<Task[]>({
  key: TASKS_KEY,
  parse: parseTasks,
  equals: areTasksEqual,
});

export function useTasks() {
  const tasks = usePersistentStore(store, EMPTY_TASKS);
  const pending = tasks.filter((task) => !task.done).length;

  function add(text: string) {
    const next: Task = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      text: text.trim(),
      done: false,
      createdAt: Date.now(),
    };
    store.set([next, ...tasks]);
  }

  function toggle(id: string) {
    store.set(
      tasks.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task
      )
    );
  }

  function remove(id: string) {
    store.set(tasks.filter((task) => task.id !== id));
  }

  return { tasks, pending, add, toggle, remove };
}
