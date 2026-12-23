/**
 * localStorage helper for HUD Dash.
 *
 * Keys are prefixed with `hud-`; values saved under the older `apex-` prefix
 * are read as a fallback so existing users keep their appearance, layout, and
 * task data after the rename. Writes are guarded because localStorage can
 * throw in private browsing or when the quota is exceeded.
 */

const KEY_PREFIX = "hud-";
const LEGACY_PREFIX = "apex-";

function legacyKeyFor(key: string): string | null {
  if (!key.startsWith(KEY_PREFIX)) return null;
  return `${LEGACY_PREFIX}${key.slice(KEY_PREFIX.length)}`;
}

export function readStoredValue(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const current = window.localStorage.getItem(key);
    if (current !== null) return current;
    const legacyKey = legacyKeyFor(key);
    if (!legacyKey) return null;
    return window.localStorage.getItem(legacyKey);
  } catch {
    return null;
  }
}

export function writeStoredValue(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeStoredValue(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
    const legacyKey = legacyKeyFor(key);
    if (legacyKey) window.localStorage.removeItem(legacyKey);
  } catch {
    // ignore
  }
}
