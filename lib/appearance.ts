export type Appearance = {
  tint: string;
  opacity: number;
  blur: number;
  deskDim: number;
};

export const APPEARANCE_KEY = "apex-appearance-v3";

export const DEFAULT_APPEARANCE: Appearance = {
  tint: "#102337",
  opacity: 0.58,
  blur: 30,
  deskDim: 0.32,
};

export const TINTS = [
  { id: "ocean", label: "Ocean", hex: "#102337" },
  { id: "navy", label: "Navy", hex: "#0d1b2a" },
  { id: "teal", label: "Teal", hex: "#0e2a31" },
  { id: "forest", label: "Forest", hex: "#142b26" },
  { id: "slate", label: "Blue slate", hex: "#192b3d" },
] as const;

export function hexToRgb(hex: string): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return "22 20 28";
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `${r} ${g} ${b}`;
}

export function clampAppearance(value: Partial<Appearance>): Appearance {
  return {
    tint: value.tint && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.tint)
      ? value.tint
      : DEFAULT_APPEARANCE.tint,
    opacity: Math.min(0.82, Math.max(0.08, value.opacity ?? DEFAULT_APPEARANCE.opacity)),
    blur: Math.min(48, Math.max(4, value.blur ?? DEFAULT_APPEARANCE.blur)),
    deskDim: Math.min(0.7, Math.max(0, value.deskDim ?? DEFAULT_APPEARANCE.deskDim)),
  };
}

export function readAppearance(): Appearance {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    return clampAppearance(JSON.parse(raw) as Partial<Appearance>);
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  root.style.setProperty("--panel-rgb", hexToRgb(appearance.tint));
  root.style.setProperty("--panel-alpha", String(appearance.opacity));
  root.style.setProperty("--panel-blur", `${appearance.blur}px`);
  root.style.setProperty("--desk-dim", String(appearance.deskDim));
}

export function persistAppearance(appearance: Appearance) {
  window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
  applyAppearance(appearance);
}
