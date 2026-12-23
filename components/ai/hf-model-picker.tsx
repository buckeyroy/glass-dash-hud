"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  formatContextLength,
  formatModelLabel,
  formatModelOwner,
  type HfChatModel,
} from "@/lib/hf-chat-models";

type ModelFilter = "all" | "tools" | "reasoning" | "vision" | "free";

const FILTER_LABELS: Record<ModelFilter, string> = {
  all: "All",
  tools: "Tools",
  reasoning: "Reasoning",
  vision: "Vision",
  free: "Free",
};

type MenuPosition = {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
};

type HfModelPickerProps = {
  models: HfChatModel[];
  value: string;
  onChange: (id: string) => void;
  live: boolean;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
};

function computePosition(rect: DOMRect): MenuPosition {
  const margin = 8;
  const gap = 8;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(
    Math.max(rect.width, 300),
    viewportWidth - margin * 2,
    560
  );
  const left = Math.min(
    Math.max(margin, rect.left),
    viewportWidth - width - margin
  );
  const spaceBelow = viewportHeight - rect.bottom - gap - margin;
  const spaceAbove = rect.top - gap - margin;
  const openBelow = spaceBelow >= 260 || spaceBelow >= spaceAbove;
  const available = openBelow ? spaceBelow : spaceAbove;
  const maxHeight = Math.min(460, Math.max(180, available));

  if (openBelow) {
    return { left, top: rect.bottom + gap, width, maxHeight };
  }
  return {
    left,
    bottom: viewportHeight - rect.top + gap,
    width,
    maxHeight,
  };
}

function isVisionModel(model: HfChatModel) {
  return model.inputModalities.some(
    (modality) => modality === "image" || modality === "video"
  );
}

function ModelBadges({ model }: { model: HfChatModel }) {
  const badges: string[] = [];
  if (model.free) badges.push("Free");
  if (model.reasoning) badges.push("Reasoning");
  if (model.supportsTools) badges.push("Tools");
  if (isVisionModel(model)) badges.push("Vision");
  if (badges.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {badges.map((badge) => (
        <span
          key={badge}
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
            badge === "Free"
              ? "bg-emerald-400/15 text-emerald-200"
              : badge === "Reasoning"
                ? "bg-purple-300/15 text-purple-100"
                : "bg-white/8 text-white/55"
          }`}
        >
          {badge}
        </span>
      ))}
    </span>
  );
}

export function HfModelPicker({
  models,
  value,
  onChange,
  live,
  loading,
  error,
  onRefresh,
}: HfModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ModelFilter>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = useMemo(
    () => models.find((model) => model.id === value),
    [models, value]
  );

  const selectedLabel =
    selected?.name ?? formatModelLabel(value) ?? "Choose a model";
  const selectedOwner = selected?.owner ?? formatModelOwner(value);

  const counts = useMemo(
    () => ({
      all: models.length,
      tools: models.filter((model) => model.supportsTools).length,
      reasoning: models.filter((model) => model.reasoning).length,
      vision: models.filter(isVisionModel).length,
      free: models.filter((model) => model.free).length,
    }),
    [models]
  );

  const filterOrder = useMemo(
    () =>
      (Object.keys(FILTER_LABELS) as ModelFilter[]).filter(
        (key) => key === "all" || counts[key] > 0
      ),
    [counts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((model) => {
      if (filter === "tools" && !model.supportsTools) return false;
      if (filter === "reasoning" && !model.reasoning) return false;
      if (filter === "vision" && !isVisionModel(model)) return false;
      if (filter === "free" && !model.free) return false;
      if (!q) return true;
      if (model.id.toLowerCase().includes(q)) return true;
      if (model.name.toLowerCase().includes(q)) return true;
      if (model.owner.toLowerCase().includes(q)) return true;
      return model.providers.some((provider) =>
        provider.toLowerCase().includes(q)
      );
    });
  }, [filter, models, query]);

  const safeActive = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  function closeMenu({ restoreFocus = false }: { restoreFocus?: boolean } = {}) {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }

  function toggleOpen() {
    if (open) {
      closeMenu();
      return;
    }
    const trigger = triggerRef.current;
    if (!trigger) return;
    const index = models.findIndex((model) => model.id === value);
    setPosition(computePosition(trigger.getBoundingClientRect()));
    setQuery("");
    setFilter("all");
    setActiveIndex(index >= 0 ? index : 0);
    setOpen(true);
  }

  function choose(id: string) {
    onChange(id);
    closeMenu({ restoreFocus: true });
  }

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      closeMenu({ restoreFocus: true });
    }

    function onResize() {
      const trigger = triggerRef.current;
      if (!trigger) return;
      setPosition(computePosition(trigger.getBoundingClientRect()));
    }

    function onScroll(event: Event) {
      const target = event.target as Node | null;
      if (target && panelRef.current?.contains(target)) return;
      setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLElement>(
      `[data-index="${safeActive}"]`
    );
    active?.scrollIntoView({ block: "nearest" });
  }, [open, safeActive, filtered.length]);

  function onSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (filtered.length) {
        setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const choice = filtered[safeActive];
      if (choice) choose(choice.id);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        title="Choose a Hugging Face cloud model"
        onClick={toggleOpen}
        className="glass-subtle liquid-btn flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition hover:bg-white/10"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-purple-300/15 text-purple-100 ring-1 ring-purple-300/25">
          <Sparkles className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-white">
            {selectedLabel}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-white/50">
            {selectedOwner ? `${selectedOwner} · ` : ""}
            {live
              ? `${models.length} cloud models · live`
              : loading
                ? "Loading cloud models…"
                : `${models.length} cloud models`}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-white/45 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && position
        ? createPortal(
            <div
              ref={panelRef}
              style={{
                position: "fixed",
                left: position.left,
                top: position.top,
                bottom: position.bottom,
                width: position.width,
                maxHeight: position.maxHeight,
                zIndex: 80,
              }}
              className="flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#081426]/95 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
            >
              <div className="shrink-0 border-b border-white/10 p-2.5">
                <div className="glass-subtle flex h-9 items-center gap-2 rounded-xl px-2.5">
                  <Search className="h-3.5 w-3.5 shrink-0 text-white/40" />
                  <Input
                    ref={searchRef}
                    value={query}
                    aria-label="Search models"
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setActiveIndex(0);
                    }}
                    onKeyDown={onSearchKeyDown}
                    placeholder={`Search ${models.length} models`}
                    className="h-full flex-1 border-0 bg-transparent p-0 text-sm text-white placeholder:text-white/40 focus-visible:ring-0"
                  />
                  {query ? (
                    <button
                      type="button"
                      title="Clear search"
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery("");
                        setActiveIndex(0);
                        searchRef.current?.focus();
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white/40 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {filterOrder.map((key) => {
                    const active = filter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setFilter(key);
                          setActiveIndex(0);
                          searchRef.current?.focus();
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                          active
                            ? "border-purple-300/50 bg-purple-300/15 text-purple-100"
                            : "border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {FILTER_LABELS[key]}
                        <span className="ml-1 text-white/35">
                          {counts[key]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/45">
                  <span>
                    {filtered.length} of {models.length}{" "}
                    {live ? "live models" : "models"}
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={onRefresh}
                    title="Refresh model list from Hugging Face"
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-white/55 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </button>
                </div>
                {error ? (
                  <p className="mt-1 text-[11px] leading-snug text-amber-200/80">
                    {error}
                  </p>
                ) : null}
              </div>

              <div
                ref={listRef}
                id={listboxId}
                role="listbox"
                aria-label="Hugging Face cloud models"
                className="min-h-0 flex-1 overflow-y-auto p-1.5"
              >
                {filtered.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-white/50">
                    {loading
                      ? "Loading models from Hugging Face…"
                      : "No models match that search or filter."}
                  </p>
                ) : (
                  filtered.map((model, index) => {
                    const isSelected = model.id === value;
                    const isActive = index === safeActive;
                    const context = formatContextLength(model.contextLength);
                    return (
                      <button
                        key={model.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-index={index}
                        title={model.id}
                        onClick={() => choose(model.id)}
                        className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          isActive ? "bg-white/10" : "hover:bg-white/7"
                        } ${isSelected ? "ring-1 ring-inset ring-emerald-300/35" : ""}`}
                      >
                        <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center">
                          {isSelected ? (
                            <Check className="h-4 w-4 text-emerald-300" />
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                            <span className="truncate text-sm font-medium text-white">
                              {model.name}
                            </span>
                            <ModelBadges model={model} />
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-white/45">
                            <span>{model.owner}</span>
                            <span>·</span>
                            <span>
                              {model.providerCount}{" "}
                              {model.providerCount === 1
                                ? "provider"
                                : "providers"}
                            </span>
                            {context ? (
                              <>
                                <span>·</span>
                                <span>{context} ctx</span>
                              </>
                            ) : null}
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
