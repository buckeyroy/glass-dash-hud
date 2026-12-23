"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Highlighter,
  MousePointer2,
  Trash2,
  X,
} from "lucide-react";
import {
  createPersistentStore,
  usePersistentStore,
} from "@/lib/persistent-store";

export type AnnotationMark = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  note: string;
  createdAt: number;
};

const ANNOTATIONS_KEY = "hud-annotations-v1";
const EMPTY_MARKS: AnnotationMark[] = [];

const marksStore = createPersistentStore<AnnotationMark[]>({
  key: ANNOTATIONS_KEY,
  parse: (raw) => {
    if (!raw) return EMPTY_MARKS;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return EMPTY_MARKS;
      return parsed.filter((item): item is AnnotationMark => {
        if (typeof item !== "object" || item === null) return false;
        const mark = item as Partial<AnnotationMark>;
        return (
          typeof mark.id === "string" &&
          typeof mark.note === "string" &&
          [mark.x, mark.y, mark.w, mark.h].every(
            (value) => typeof value === "number" && Number.isFinite(value)
          )
        );
      });
    } catch {
      return EMPTY_MARKS;
    }
  },
  equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
});

type DraftRect = { x: number; y: number; w: number; h: number };

type PendingMark = { x: number; y: number; w: number; h: number };

function clampRect(
  start: { x: number; y: number },
  end: { x: number; y: number }
): DraftRect {
  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const right = Math.max(start.x, end.x);
  const bottom = Math.max(start.y, end.y);
  return {
    x: Math.round(left),
    y: Math.round(top),
    w: Math.round(right - left),
    h: Math.round(bottom - top),
  };
}

function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => false);
  }
  return Promise.resolve(false);
}

function buildNotes(markCount: number): string {
  const viewport =
    typeof window === "undefined"
      ? ""
      : ` (viewport ${Math.round(window.innerWidth)}×${Math.round(
          window.innerHeight
        )} px)`;
  const lines = marksStore.getSnapshot().map((mark, index) => {
    const note = mark.note.trim() || "(no note)";
    return `${index + 1}. [x=${mark.x}, y=${mark.y}, w=${mark.w}, h=${mark.h}] — ${note}`;
  });
  return `HUD Dash annotation notes${viewport}\n${markCount} marked area${
    markCount === 1 ? "" : "s"
  }:\n${lines.join("\n")}`;
}

export function AnnotationLayer() {
  const marks = usePersistentStore(marksStore, EMPTY_MARKS);
  const [active, setActive] = useState(false);
  const [draft, setDraft] = useState<DraftRect | null>(null);
  const [pending, setPending] = useState<PendingMark | null>(null);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const draftStart = useRef<{ x: number; y: number } | null>(null);
  const copiedTimer = useRef(0);

  const setMarks = useCallback((next: AnnotationMark[]) => {
    marksStore.set(next);
  }, []);

  function toggleActive() {
    setActive((value) => !value);
    setDraft(null);
    setPending(null);
    setNote("");
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (pending) {
          setPending(null);
          setNote("");
        } else if (draft) {
          setDraft(null);
          draftStart.current = null;
        } else if (active) {
          setActive(false);
        }
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "m"
      ) {
        event.preventDefault();
        setActive((value) => !value);
        setDraft(null);
        setPending(null);
        setNote("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, draft, pending]);

  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);

  useEffect(() => {
    return () => window.clearTimeout(copiedTimer.current);
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pending) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draftStart.current = { x: event.clientX, y: event.clientY };
    setDraft({ x: event.clientX, y: event.clientY, w: 0, h: 0 });
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = draftStart.current;
    if (!start) return;
    setDraft(clampRect(start, { x: event.clientX, y: event.clientY }));
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const start = draftStart.current;
    draftStart.current = null;
    setDraft(null);
    if (!start) return;
    const rect = clampRect(start, { x: event.clientX, y: event.clientY });
    if (rect.w < 10 || rect.h < 10) return;
    setPending(rect);
    setNote("");
  }

  function commitPending() {
    if (!pending) return;
    const mark: AnnotationMark = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      ...pending,
      note: note.trim(),
      createdAt: Date.now(),
    };
    setMarks([...marksStore.getSnapshot(), mark]);
    setPending(null);
    setNote("");
  }

  function cancelPending() {
    setPending(null);
    setNote("");
  }

  function removeMark(id: string) {
    setMarks(marksStore.getSnapshot().filter((mark) => mark.id !== id));
  }

  function clearAll() {
    setMarks([]);
    setPending(null);
    setNote("");
  }

  function onCopy() {
    if (marks.length === 0) return;
    void copyText(buildNotes(marks.length)).then((ok) => {
      if (!ok) return;
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <>
      <button
        type="button"
        title="Annotate / mark up feedback (Ctrl+Shift+M)"
        aria-label="Annotate the panel"
        aria-pressed={active}
        onClick={toggleActive}
        className={`annotation-trigger liquid-btn fixed bottom-20 left-4 z-[60] flex h-11 items-center gap-2 rounded-full border px-3 text-xs font-medium shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-xl transition lg:bottom-5 lg:left-5 ${
          active
            ? "border-emerald-400/60 bg-emerald-400/20 text-emerald-100"
            : "border-white/12 bg-black/45 text-white/75 hover:bg-black/60 hover:text-white"
        }`}
      >
        <Highlighter className="h-4 w-4" />
        <span className="hidden sm:inline">Mark up</span>
        {marks.length > 0 ? (
          <span
            className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
              active
                ? "bg-emerald-400 text-emerald-950"
                : "bg-emerald-400/20 text-emerald-200"
            }`}
          >
            {marks.length}
          </span>
        ) : null}
      </button>

      {active ? (
        <div
          className="annotation-overlay fixed inset-0 z-[65] cursor-crosshair touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="pointer-events-none absolute inset-0 bg-emerald-950/10" />

          {marks.map((mark, index) => (
            <div
              key={mark.id}
              className="pointer-events-auto absolute rounded-xl border-2 border-dashed border-amber-300/90 bg-amber-300/12 shadow-[0_0_0_1px_rgba(0,0,0,0.35),0_10px_30px_rgba(0,0,0,0.3)]"
              style={{
                left: mark.x,
                top: mark.y,
                width: mark.w,
                height: mark.h,
              }}
            >
              <span className="absolute -left-2.5 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-300 text-[11px] font-bold text-amber-950 shadow">
                {index + 1}
              </span>
              <button
                type="button"
                title="Remove this mark"
                aria-label={`Remove annotation ${index + 1}`}
                onClick={() => removeMark(mark.id)}
                className="absolute -right-2.5 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow transition hover:bg-rose-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              {mark.note ? (
                <div className="absolute left-0 top-full mt-1.5 max-w-[280px] rounded-xl border border-amber-300/40 bg-black/80 px-2.5 py-1.5 text-xs leading-snug text-amber-50 shadow-lg backdrop-blur">
                  {mark.note}
                </div>
              ) : null}
            </div>
          ))}

          {draft && (draft.w > 0 || draft.h > 0) ? (
            <div
              className="pointer-events-none absolute rounded-xl border-2 border-emerald-300 bg-emerald-300/15"
              style={{
                left: draft.x,
                top: draft.y,
                width: draft.w,
                height: draft.h,
              }}
            />
          ) : null}

          {pending ? (
            <div
              className="pointer-events-auto absolute z-10 w-64 rounded-2xl border border-white/15 bg-black/85 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl"
              style={{
                left: Math.min(pending.x, Math.max(12, window.innerWidth - 268)),
                top:
                  pending.y + pending.h + 12 > window.innerHeight - 120
                    ? Math.max(12, pending.y - 120)
                    : pending.y + pending.h + 12,
              }}
              onPointerDown={(event) => event.stopPropagation()}
              onPointerUp={(event) => event.stopPropagation()}
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                Selected area · note
              </p>
              <textarea
                autoFocus
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    commitPending();
                  }
                }}
                placeholder="What should change here?"
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
              />
              <div className="mt-2 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={cancelPending}
                  className="rounded-lg px-2.5 py-1 text-xs text-white/55 hover:bg-white/8 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={commitPending}
                  className="liquid-btn flex items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-xs font-semibold text-emerald-950 hover:bg-emerald-300"
                >
                  <Check className="h-3.5 w-3.5" />
                  Add mark
                </button>
              </div>
            </div>
          ) : null}

          <div
            className="pointer-events-auto absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/12 bg-black/70 px-2 py-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
          >
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[11px] font-medium text-emerald-100">
              <MousePointer2 className="h-3.5 w-3.5" />
              Drag to box an area
            </span>
            <button
              type="button"
              title="Copy all notes to the clipboard"
              disabled={marks.length === 0}
              onClick={onCopy}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy notes"}
            </button>
            <button
              type="button"
              title="Remove every annotation"
              disabled={marks.length === 0}
              onClick={clearAll}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-white/70 transition hover:bg-rose-400/15 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
            <button
              type="button"
              onClick={() => setActive(false)}
              className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/16"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
