export type Backdrop = "image" | "gradient";
export type MotionPreset = "off" | "subtle" | "fluid" | "cinematic";
export type IconSetId = "line" | "duotone" | "filled" | "glyph";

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
  motion: MotionPreset;
  iconSet: IconSetId;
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
  motion: "fluid",
  iconSet: "line",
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

export const MOTION_PRESETS: {
  id: MotionPreset;
  label: string;
  blurb: string;
}[] = [
  { id: "off", label: "Off", blurb: "Instant, no motion" },
  { id: "subtle", label: "Subtle", blurb: "Soft fades only" },
  { id: "fluid", label: "Fluid", blurb: "Spring slides and lifts" },
  { id: "cinematic", label: "Cinematic", blurb: "Stagger, scale, glow" },
];

export const ICON_SETS: {
  id: IconSetId;
  label: string;
  blurb: string;
}[] = [
  { id: "line", label: "Line", blurb: "Thin outlines" },
  { id: "duotone", label: "Duotone", blurb: "Stroke plus tint fill" },
  { id: "filled", label: "Filled", blurb: "Solid glyphs" },
  { id: "glyph", label: "Glyph", blurb: "Bolder pictorial set" },
];

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const MOTION_IDS: readonly MotionPreset[] = ["off", "subtle", "fluid", "cinematic"];
const ICON_IDS: readonly IconSetId[] = ["line", "duotone", "filled", "glyph"];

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

function includes<T extends string>(
  values: readonly T[],
  value: unknown
): value is T {
  return typeof value === "string" && values.includes(value as T);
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
    motion: includes(MOTION_IDS, value.motion)
      ? value.motion
      : DEFAULT_APPEARANCE.motion,
    iconSet: includes(ICON_IDS, value.iconSet)
      ? value.iconSet
      : DEFAULT_APPEARANCE.iconSet,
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
  root.dataset.motion = appearance.motion;
  root.dataset.icons = appearance.iconSet;
}

export function persistAppearance(appearance: Appearance) {
  window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
  applyAppearance(appearance);
}
