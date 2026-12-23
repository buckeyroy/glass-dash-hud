"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  readStoredValue,
  removeStoredValue,
  writeStoredValue,
} from "@/lib/storage";

export type FloatingGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FloatingCorner =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

type Interaction =
  | {
      kind: "move";
      startX: number;
      startY: number;
      originX: number;
      originY: number;
    }
  | {
      kind: "resize";
      startX: number;
      startY: number;
      originW: number;
      originH: number;
    };

const EDGE = 12;
/** Viewport distance at which releasing a drag magnetizes the window to an edge/corner. */
const SNAP_THRESHOLD = 56;

type FloatingGeometryOptions = {
  storageKey: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth?: number;
  minHeight?: number;
  defaultX?: number;
  defaultY?: number;
  onEscape?: () => void;
};

export function useFloatingGeometry<T extends HTMLElement = HTMLDivElement>({
  storageKey,
  defaultWidth,
  defaultHeight,
  minWidth = 280,
  minHeight = 220,
  defaultX,
  defaultY,
  onEscape,
}: FloatingGeometryOptions) {
  const clamp = useCallback(
    (geo: FloatingGeometry): FloatingGeometry => {
      if (typeof window === "undefined") return geo;
      const maxW = Math.max(minWidth, window.innerWidth - EDGE * 2);
      const maxH = Math.max(minHeight, window.innerHeight - EDGE * 2);
      const width = Math.min(Math.max(geo.width, minWidth), maxW);
      const height = Math.min(Math.max(geo.height, minHeight), maxH);
      const maxX = Math.max(EDGE, window.innerWidth - width - EDGE);
      const maxY = Math.max(EDGE, window.innerHeight - height - EDGE);
      return {
        width,
        height,
        x: Math.min(Math.max(geo.x, EDGE), maxX),
        y: Math.min(Math.max(geo.y, EDGE), maxY),
      };
    },
    [minHeight, minWidth]
  );

  const readInitial = useCallback((): FloatingGeometry => {
    const raw = readStoredValue(storageKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<FloatingGeometry>;
        if (
          typeof parsed.x === "number" &&
          typeof parsed.y === "number" &&
          typeof parsed.width === "number" &&
          typeof parsed.height === "number" &&
          [parsed.x, parsed.y, parsed.width, parsed.height].every(Number.isFinite)
        ) {
          return clamp({
            x: parsed.x,
            y: parsed.y,
            width: parsed.width,
            height: parsed.height,
          });
        }
      } catch {
        // fall through to defaults
      }
    }
    if (typeof window === "undefined") {
      return { x: 32, y: 56, width: defaultWidth, height: defaultHeight };
    }
    const width = Math.min(
      defaultWidth,
      Math.max(minWidth, window.innerWidth - EDGE * 2)
    );
    const height = Math.min(
      defaultHeight,
      Math.max(minHeight, window.innerHeight - EDGE * 2)
    );
    return clamp({
      x: defaultX ?? Math.max(EDGE, window.innerWidth - width - 32),
      y: defaultY ?? 56,
      width,
      height,
    });
  }, [
    clamp,
    defaultHeight,
    defaultWidth,
    defaultX,
    defaultY,
    minHeight,
    minWidth,
    storageKey,
  ]);

  const [geo, setGeo] = useState<FloatingGeometry>(() => readInitial());
  const [interacting, setInteracting] = useState(false);
  const rootRef = useRef<T>(null);
  const geoRef = useRef(geo);
  const interactionRef = useRef<Interaction | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const applyGeometry = useCallback(
    (next: FloatingGeometry) => {
      const clamped = clamp(next);
      geoRef.current = clamped;
      setGeo(clamped);
    },
    [clamp]
  );

  const geometryForCorner = useCallback(
    (corner: FloatingCorner, current: FloatingGeometry): FloatingGeometry => {
      if (typeof window === "undefined") return current;
      const maxX = Math.max(EDGE, window.innerWidth - current.width - EDGE);
      const maxY = Math.max(EDGE, window.innerHeight - current.height - EDGE);
      return clamp({
        ...current,
        x: corner.endsWith("left") ? EDGE : maxX,
        y: corner.startsWith("top") ? EDGE : maxY,
      });
    },
    [clamp]
  );

  const snapToCorner = useCallback(
    (corner: FloatingCorner) => {
      applyGeometry(geometryForCorner(corner, geoRef.current));
      writeStoredValue(storageKey, JSON.stringify(geoRef.current));
    },
    [applyGeometry, geometryForCorner, storageKey]
  );

  const snapAfterMove = useCallback(
    (next: FloatingGeometry): FloatingGeometry => {
      if (typeof window === "undefined") return next;
      let { x, y } = next;
      if (x - EDGE <= SNAP_THRESHOLD) {
        x = EDGE;
      } else if (window.innerWidth - (x + next.width) - EDGE <= SNAP_THRESHOLD) {
        x = window.innerWidth - next.width - EDGE;
      }
      if (y - EDGE <= SNAP_THRESHOLD) {
        y = EDGE;
      } else if (window.innerHeight - (y + next.height) - EDGE <= SNAP_THRESHOLD) {
        y = window.innerHeight - next.height - EDGE;
      }
      return clamp({ ...next, x, y });
    },
    [clamp]
  );

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    function onResize() {
      applyGeometry(geoRef.current);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [applyGeometry]);

  useEffect(() => {
    if (!onEscape) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onEscape?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const startInteraction = useCallback(
    (event: ReactPointerEvent, next: Interaction) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      cleanupRef.current?.();
      setInteracting(true);

      const root = rootRef.current;
      const iframes = root ? Array.from(root.querySelectorAll("iframe")) : [];
      const prevUserSelect = document.body.style.userSelect;
      const prevCursor = document.body.style.cursor;
      iframes.forEach((frame) => {
        frame.style.pointerEvents = "none";
      });
      document.body.style.userSelect = "none";
      document.body.style.cursor =
        next.kind === "move" ? "grabbing" : "nwse-resize";

      function onMove(moveEvent: PointerEvent) {
        const current = interactionRef.current;
        if (!current) return;
        const dx = moveEvent.clientX - current.startX;
        const dy = moveEvent.clientY - current.startY;
        if (current.kind === "move") {
          applyGeometry({
            ...geoRef.current,
            x: current.originX + dx,
            y: current.originY + dy,
          });
        } else {
          const maxW = Math.max(
            minWidth,
            window.innerWidth - geoRef.current.x - EDGE
          );
          const maxH = Math.max(
            minHeight,
            window.innerHeight - geoRef.current.y - EDGE
          );
          applyGeometry({
            ...geoRef.current,
            width: Math.min(Math.max(current.originW + dx, minWidth), maxW),
            height: Math.min(Math.max(current.originH + dy, minHeight), maxH),
          });
        }
      }

      function cleanup() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        window.removeEventListener("blur", onUp);
        iframes.forEach((frame) => {
          frame.style.pointerEvents = "";
        });
        document.body.style.userSelect = prevUserSelect;
        document.body.style.cursor = prevCursor;
        interactionRef.current = null;
        cleanupRef.current = null;
        setInteracting(false);
      }

      function onUp() {
        const current = interactionRef.current;
        cleanup();
        if (current?.kind === "move") {
          applyGeometry(snapAfterMove(geoRef.current));
        }
        writeStoredValue(storageKey, JSON.stringify(geoRef.current));
      }

      interactionRef.current = next;
      cleanupRef.current = cleanup;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      window.addEventListener("blur", onUp);
    },
    [applyGeometry, minHeight, minWidth, snapAfterMove, storageKey]
  );

  const beginMove = useCallback(
    (event: ReactPointerEvent) => {
      if (
        (event.target as HTMLElement).closest(
          "button, a, input, label, [data-no-drag]"
        )
      ) {
        return;
      }
      startInteraction(event, {
        kind: "move",
        startX: event.clientX,
        startY: event.clientY,
        originX: geoRef.current.x,
        originY: geoRef.current.y,
      });
    },
    [startInteraction]
  );

  const beginResize = useCallback(
    (event: ReactPointerEvent) => {
      startInteraction(event, {
        kind: "resize",
        startX: event.clientX,
        startY: event.clientY,
        originW: geoRef.current.width,
        originH: geoRef.current.height,
      });
    },
    [startInteraction]
  );

  const setGeometry = useCallback(
    (next: Partial<FloatingGeometry>) => {
      applyGeometry({ ...geoRef.current, ...next });
      writeStoredValue(storageKey, JSON.stringify(geoRef.current));
    },
    [applyGeometry, storageKey]
  );

  const resetGeometry = useCallback(() => {
    removeStoredValue(storageKey);
    const width = Math.min(
      defaultWidth,
      Math.max(minWidth, window.innerWidth - EDGE * 2)
    );
    const height = Math.min(
      defaultHeight,
      Math.max(minHeight, window.innerHeight - EDGE * 2)
    );
    applyGeometry({
      x: defaultX ?? Math.max(EDGE, window.innerWidth - width - 32),
      y: defaultY ?? 56,
      width,
      height,
    });
  }, [
    applyGeometry,
    defaultHeight,
    defaultWidth,
    defaultX,
    defaultY,
    minHeight,
    minWidth,
    storageKey,
  ]);

  return {
    geo,
    rootRef,
    beginMove,
    beginResize,
    snapToCorner,
    setGeometry,
    resetGeometry,
    interacting,
  };
}

