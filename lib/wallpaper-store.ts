/**
 * Wallpaper image storage for HUD Dash.
 *
 * Uploaded wallpapers are stored as Blobs in IndexedDB so they don't consume
 * the small localStorage quota. The legacy `hud-bg-image-v1` data URL is read
 * and migrated automatically, and a small-image localStorage fallback remains
 * for browsers where IndexedDB is unavailable.
 */

import { readStoredValue, removeStoredValue, writeStoredValue } from "@/lib/storage";

const DB_NAME = "hud-wallpaper-v1";
const DB_VERSION = 1;
const STORE_NAME = "wallpapers";
const RECORD_KEY = "current";
const LEGACY_BG_IMAGE_KEY = "hud-bg-image-v1";
const MAX_FALLBACK_BYTES = 1_200_000;

let objectUrl: string | null = null;
let fallbackDataUrl: string | null = null;
let loadPromise: Promise<string | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      let result: Blob | null = null;
      request.onsuccess = () => {
        result = request.result instanceof Blob ? request.result : null;
      };
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
      tx.onabort = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function idbPut(blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(blob, RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbDelete(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error("decode failed");
  return response.blob();
}

function scheduleRevoke(url: string | null) {
  if (!url || typeof window === "undefined") return;
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function rememberBlob(blob: Blob): string {
  const previous = objectUrl;
  fallbackDataUrl = null;
  objectUrl = URL.createObjectURL(blob);
  scheduleRevoke(previous);
  return objectUrl;
}

/**
 * Return a usable URL for the current wallpaper, migrating the legacy data URL
 * into IndexedDB the first time it is encountered.
 */
export function loadWallpaperUrl(): Promise<string | null> {
  if (objectUrl) return Promise.resolve(objectUrl);
  if (fallbackDataUrl) return Promise.resolve(fallbackDataUrl);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const stored = await idbGet();
      if (stored) return rememberBlob(stored);

      const legacy = readStoredValue(LEGACY_BG_IMAGE_KEY);
      if (!legacy) return null;

      try {
        const blob = await dataUrlToBlob(legacy);
        if (await idbPut(blob)) {
          removeStoredValue(LEGACY_BG_IMAGE_KEY);
        }
        return rememberBlob(blob);
      } catch {
        fallbackDataUrl = legacy;
        return legacy;
      }
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

/** Persist a processed wallpaper blob, preferring IndexedDB. */
export async function saveWallpaper(blob: Blob): Promise<boolean> {
  if (await idbPut(blob)) {
    removeStoredValue(LEGACY_BG_IMAGE_KEY);
    rememberBlob(blob);
    return true;
  }
  if (blob.size > MAX_FALLBACK_BYTES) return false;
  try {
    const dataUrl = await blobToDataUrl(blob);
    if (!writeStoredValue(LEGACY_BG_IMAGE_KEY, dataUrl)) return false;
    const previous = objectUrl;
    objectUrl = null;
    fallbackDataUrl = dataUrl;
    scheduleRevoke(previous);
    return true;
  } catch {
    return false;
  }
}

export async function clearWallpaper(): Promise<void> {
  await idbDelete();
  removeStoredValue(LEGACY_BG_IMAGE_KEY);
  const previous = objectUrl;
  objectUrl = null;
  fallbackDataUrl = null;
  scheduleRevoke(previous);
}

export async function hasWallpaper(): Promise<boolean> {
  if (objectUrl || fallbackDataUrl) return true;
  if (await idbGet()) return true;
  return Boolean(readStoredValue(LEGACY_BG_IMAGE_KEY));
}
