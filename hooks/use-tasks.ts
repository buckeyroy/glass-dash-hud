"use client";

import { useSyncExternalStore } from "react";

export type Task = {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
};

const TASKS_KEY = "apex-tasks-v1";
const CHANGE_EVENT = "apex-tasks-change";
const EMPTY_TASKS: Task[] = [];

function readTasks(): Task[] {
  if (typeof window === "undefined") return EMPTY_TASKS;
  try {
    const raw = window.localStorage.getItem(TASKS_KEY);
    if (!raw) return EMPTY_TASKS;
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

function isEqual(a: Task[], b: Task[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (task, i) =>
      task.id === b[i].id &&
      task.text === b[i].text &&
      task.done === b[i].done &&
      task.createdAt === b[i].createdAt
  );
}

class TasksStore {
  private listeners = new Set<() => void>();
  private tasks: Task[];

  constructor() {
    this.tasks = readTasks();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  getSnapshot() {
    return this.tasks;
  }

  setTasks(next: Task[]) {
    if (isEqual(this.tasks, next)) return;
    this.tasks = next;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TASKS_KEY, JSON.stringify(next));
    }
    this.notify();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  }

  refreshFromStorage() {
    const next = readTasks();
    if (isEqual(this.tasks, next)) return;
    this.tasks = next;
    this.notify();
  }
}

const store = new TasksStore();

function subscribe(onChange: () => void) {
  const unsubscribe = store.subscribe(onChange);

  function onStorage(event: StorageEvent) {
    if (event.key === TASKS_KEY) {
      store.refreshFromStorage();
    }
  }

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, onChange);
  }
  return () => {
    unsubscribe();
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, onChange);
    }
  };
}

function getSnapshot() {
  return store.getSnapshot();
}

function getServerSnapshot() {
  return EMPTY_TASKS;
}

export function useTasks() {
  const tasks = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pending = tasks.filter((task) => !task.done).length;

  function add(text: string) {
    const next: Task = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      text: text.trim(),
      done: false,
      createdAt: Date.now(),
    };
    store.setTasks([next, ...tasks]);
  }

  function toggle(id: string) {
    store.setTasks(
      tasks.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task
      )
    );
  }

  function remove(id: string) {
    store.setTasks(tasks.filter((task) => task.id !== id));
  }

  return { tasks, pending, add, toggle, remove };
}
