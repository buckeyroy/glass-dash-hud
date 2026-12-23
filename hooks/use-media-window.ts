"use client";

import { useCallback, useSyncExternalStore } from "react";

export type FloatingMedia = {
  videoId: string;
  title: string;
  channel: string;
};

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

let currentMedia: FloatingMedia | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return currentMedia;
}

function getServerSnapshot() {
  return null;
}

export function useMediaWindow() {
  const media = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const open = useCallback((next: FloatingMedia) => {
    if (!VIDEO_ID_PATTERN.test(next.videoId)) return;
    const title = next.title.trim() || "Video";
    const channel = next.channel.trim() || "YouTube";
    if (
      currentMedia &&
      currentMedia.videoId === next.videoId &&
      currentMedia.title === title &&
      currentMedia.channel === channel
    ) {
      return;
    }
    currentMedia = { videoId: next.videoId, title, channel };
    listeners.forEach((listener) => listener());
  }, []);

  const close = useCallback(() => {
    if (currentMedia === null) return;
    currentMedia = null;
    listeners.forEach((listener) => listener());
  }, []);

  return { media, open, close };
}
