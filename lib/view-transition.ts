"use client";

import { flushSync } from "react-dom";

type ViewTransitionLike = {
  updateCallbackDone: Promise<void>;
};

type DocumentWithViewTransition = Document & {
  startViewTransition?: (update: () => void | Promise<void>) => ViewTransitionLike;
};

let capturing = false;

/**
 * True while a View Transition is flushing its layout update. The FLIP layout
 * effect checks this so it does not fight the browser's snapshot morph.
 */
export function isViewTransitionCapturing() {
  return capturing;
}

/**
 * Run a layout-changing state update inside a View Transition when the browser
 * supports it and motion is enabled. Named tiles (`view-transition-name`) morph
 * position and size together; callers fall back to their own FLIP animation
 * when this is a plain synchronous update.
 */
export function withViewTransition(update: () => void, enabled: boolean) {
  const doc = typeof document === "undefined"
    ? undefined
    : (document as DocumentWithViewTransition);
  if (!enabled || !doc || typeof doc.startViewTransition !== "function") {
    update();
    return;
  }
  try {
    const transition = doc.startViewTransition(() => {
      capturing = true;
      try {
        flushSync(update);
      } finally {
        capturing = false;
      }
    });
    transition.updateCallbackDone.catch(() => {});
  } catch {
    capturing = false;
    update();
  }
}
