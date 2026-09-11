export type Backdrop = "image" | "gradient";

export type Appearance = {
  tint: string;
  opacity: number;
  blur: number;
  deskDim: number;
  backdrop: Backdrop;
  gradientFrom: string;
  gradientTo: string;
  gradientAngle: number;
  liquid: boolean;
  floatingSidebar: boolean;
  floatingAddressBar: boolean;
  addressBarWidth: number;
  sidebarWidth: number;
};

export const APPEARANCE_KEY = "apex-appearance-v4";

export const DEFAULT_APPEARANCE: Appearance = {
  tint: "#102337",
  opacity: 0.42,
  blur: 28,
  deskDim: 0.22,
  backdrop: "image",
  gradientFrom: "#0ea5e9",
  gradientTo: "#7c3aed",
  gradientAngle: 135,
  liquid: true,
  floatingSidebar: false,
  floatingAddressBar: false,
  addressBarWidth: 720,
  sidebarWidth: 232,
};

export const TINTS = [
  { id: "ocean", label: "Ocean", hex: "#102337" },
  { id: "navy", label: "Navy", hex: "#0d1b2a" },
  { id: "teal", label: "Teal", hex: "#0e2a31" },
  { id: "forest", label: "Forest", hex: "#142b26" },
  { id: "slate", label: "Blue slate", hex: "#192b3d" },
] as const;

export const GRADIENT_PRESETS = [
  { id: "aurora", label: "Aurora", from: "#0ea5e9", to: "#7c3aed" },
  { id: "sunset", label: "Sunset", from: "#f97316", to: "#db2777" },
  { id: "mint", label: "Mint", from: "#10b981", to: "#0ea5e9" },
  { id: "dusk", label: "Dusk", from: "#1e3a8a", to: "#0f172a" },
  { id: "ember", label: "Ember", from: "#ef4444", to: "#7c2d12" },
] as const;

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function safeHex(value: string | undefined, fallback: string): string {
  return value && HEX_RE.test(value) ? value : fallback;
}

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
    tint: safeHex(value.tint, DEFAULT_APPEARANCE.tint),
    opacity: clamp(value.opacity ?? DEFAULT_APPEARANCE.opacity, 0.04, 0.85),
    blur: clamp(value.blur ?? DEFAULT_APPEARANCE.blur, 0, 48),
    deskDim: clamp(value.deskDim ?? DEFAULT_APPEARANCE.deskDim, 0, 0.7),
    backdrop: value.backdrop === "gradient" ? "gradient" : "image",
    gradientFrom: safeHex(value.gradientFrom, DEFAULT_APPEARANCE.gradientFrom),
    gradientTo: safeHex(value.gradientTo, DEFAULT_APPEARANCE.gradientTo),
    gradientAngle: clamp(
      Math.round(value.gradientAngle ?? DEFAULT_APPEARANCE.gradientAngle),
      0,
      360
    ),
    liquid:
      typeof value.liquid === "boolean"
        ? value.liquid
        : DEFAULT_APPEARANCE.liquid,
    floatingSidebar:
      typeof value.floatingSidebar === "boolean"
        ? value.floatingSidebar
        : DEFAULT_APPEARANCE.floatingSidebar,
    floatingAddressBar:
      typeof value.floatingAddressBar === "boolean"
        ? value.floatingAddressBar
        : DEFAULT_APPEARANCE.floatingAddressBar,
    addressBarWidth: clamp(
      Math.round(value.addressBarWidth ?? DEFAULT_APPEARANCE.addressBarWidth),
      360,
      1100
    ),
    sidebarWidth: clamp(
      Math.round(value.sidebarWidth ?? DEFAULT_APPEARANCE.sidebarWidth),
      190,
      420
    ),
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
  root.style.setProperty("--desk-from", appearance.gradientFrom);
  root.style.setProperty("--desk-to", appearance.gradientTo);
  root.style.setProperty("--desk-angle", `${appearance.gradientAngle}deg`);
  root.dataset.backdrop = appearance.backdrop;
  root.dataset.liquid = appearance.liquid ? "on" : "off";
}

export function persistAppearance(appearance: Appearance) {
  window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
  applyAppearance(appearance);
}
