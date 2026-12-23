"use client";

import { useEffect, useState } from "react";

/**
 * Structural animations (FLIP reorder, tile exit) should stop when the OS asks
 * for reduced motion OR when the appearance drawer's Motion preset is "off".
 */
export function useMotionEnabled() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const off = document.documentElement.dataset.motion === "off";
      setEnabled(!media.matches && !off);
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
