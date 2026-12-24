"use client";

import { useEffect, useState } from "react";

/**
 * Structural animations (FLIP reorder, tile exit, cascade enter) should stop
 * when the Motion preset is "off". Explicit Full / Cinematic choices in the
 * Appearance drawer win over the OS reduced-motion setting; Subtle and the
 * pre-hydration default still respect it.
 */
export function useMotionEnabled() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const mode = document.documentElement.dataset.motion;
      if (mode === "off") {
        setEnabled(false);
        return;
      }
      if (mode === "fluid" || mode === "cinematic") {
        setEnabled(true);
        return;
      }
      setEnabled(!media.matches);
    };
    update();
    media.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  return enabled;
}
