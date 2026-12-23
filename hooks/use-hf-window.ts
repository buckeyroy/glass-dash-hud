"use client";

import { useCallback, useSyncExternalStore } from "react";

const SPACE_ID_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

let currentSpace: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return currentSpace;
}

function getServerSnapshot() {
  return null;
}

export function useHfWindow() {
  const spaceId = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const open = useCallback((id: string) => {
    const trimmed = id.trim();
    if (!SPACE_ID_PATTERN.test(trimmed)) return;
    if (currentSpace === trimmed) return;
    currentSpace = trimmed;
    listeners.forEach((listener) => listener());
  }, []);

  const close = useCallback(() => {
    if (currentSpace === null) return;
    currentSpace = null;
    listeners.forEach((listener) => listener());
  }, []);

  return { spaceId, open, close };
}

let currentChat = false;
const chatListeners = new Set<() => void>();

function subscribeChat(listener: () => void) {
  chatListeners.add(listener);
  return () => {
    chatListeners.delete(listener);
  };
}

function getChatSnapshot() {
  return currentChat;
}

function getChatServerSnapshot() {
  return false;
}

export function useHfChatWindow() {
  const open = useSyncExternalStore(
    subscribeChat,
    getChatSnapshot,
    getChatServerSnapshot
  );

  const show = useCallback(() => {
    if (currentChat) return;
    currentChat = true;
    chatListeners.forEach((listener) => listener());
  }, []);

  const close = useCallback(() => {
    if (!currentChat) return;
    currentChat = false;
    chatListeners.forEach((listener) => listener());
  }, []);

  return { open, show, close };
}
