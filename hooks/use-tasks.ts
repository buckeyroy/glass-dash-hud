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

function readTasks(): Task[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Task =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Task).id === "string" &&
        typeof (item as Task).text === "string" &&
        typeof (item as Task).done === "boolean"
    );
  } catch {
    return [];
  }
}

function writeTasks(tasks: Task[]) {
  window.localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getSnapshot() {
  return readTasks();
}

function getServerSnapshot() {
  return [] as Task[];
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
    writeTasks([next, ...tasks]);
  }

  function toggle(id: string) {
    writeTasks(
      tasks.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task
      )
    );
  }

  function remove(id: string) {
    writeTasks(tasks.filter((task) => task.id !== id));
  }

  return { tasks, pending, add, toggle, remove };
}
