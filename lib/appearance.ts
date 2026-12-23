import { readStoredValue, removeStoredValue, writeStoredValue } from "@/lib/storage";

export type Backdrop = "image" | "color" | "gradient" | "custom" | "preset";
export type WallpaperPosition = "center" | "top" | "bottom";
export type MotionPreset = "off" | "subtle" | "fluid" | "cinematic";
export type IconSetId = "line" | "duotone" | "filled" | "glyph";
export type ButtonShape = "pill" | "rounded" | "sharp";
export type IconWeight = "thin" | "regular" | "bold";

export type Appearance = {
  tint: string;
  opacity: number;
  blur: number;
  deskDim: number;
  backdrop: Backdrop;
  gradientFrom: string;
  gradientTo: string;
  gradientAngle: number;
  bgColor: string;
  /** Id of the selected built-in wallpaper (see `BUILTIN_WALLPAPERS`). */
  wallpaperPreset: string;
  wallpaperPosition: WallpaperPosition;
  /** Film-grain overlay strength, 0 = solid paint. */
  grain: number;
  liquid: boolean;
  motion: MotionPreset;
  iconSet: IconSetId;
  buttonShape: ButtonShape;
  iconWeight: IconWeight;
  floatingSidebar: boolean;
  sidebarWidth: number;
  /** Pin the left menu as an icon-only rail that expands on hover/focus. */
  pinnedRail: boolean;
  fontFamily: string;
  fontColor: string;
  fontScale: number;
  hoverLift: number;
  hoverScale: number;
  pressScale: number;
  hoverWobble: number;
};

export const FONTS = [
  {
    id: "sans",
    label: "Sans",
    stack: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
  },
  {
    id: "system",
    label: "System",
    stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  {
    id: "serif",
    label: "Serif",
    stack: "Georgia, 'Times New Roman', ui-serif, serif",
  },
  {
    id: "mono",
    label: "Mono",
    stack: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  },
  {
    id: "rounded",
    label: "Rounded",
    stack: "ui-rounded, 'SF Pro Rounded', 'Segoe UI', system-ui, sans-serif",
  },
] as const;

export const BUTTON_SHAPES: {
  id: ButtonShape;
  label: string;
  blurb: string;
}[] = [
  { id: "pill", label: "Pill", blurb: "Fully rounded capsules" },
  { id: "rounded", label: "Rounded", blurb: "Soft 14px corners" },
  { id: "sharp", label: "Sharp", blurb: "Crisp technical corners" },
];

export const ICON_WEIGHTS: {
  id: IconWeight;
  label: string;
  blurb: string;
}[] = [
  { id: "thin", label: "Thin", blurb: "Delicate 1.5px strokes" },
  { id: "regular", label: "Regular", blurb: "Balanced default weight" },
  { id: "bold", label: "Bold", blurb: "Confident 2.6px strokes" },
];

const LEGACY_BG_IMAGE_KEY = "hud-bg-image-v1";

/** @deprecated Use the wallpaper store helpers in `lib/wallpaper-store.ts`. */
export function readBgImage(): string | null {
  return readStoredValue(LEGACY_BG_IMAGE_KEY);
}

/** @deprecated Use the wallpaper store helpers in `lib/wallpaper-store.ts`. */
export function writeBgImage(dataUrl: string): boolean {
  return writeStoredValue(LEGACY_BG_IMAGE_KEY, dataUrl);
}

/** @deprecated Use the wallpaper store helpers in `lib/wallpaper-store.ts`. */
export function clearBgImage() {
  removeStoredValue(LEGACY_BG_IMAGE_KEY);
}

export const APPEARANCE_KEY = "hud-appearance-v4";

export const DEFAULT_APPEARANCE: Appearance = {
  tint: "#102337",
  opacity: 0.42,
  blur: 28,
  deskDim: 0.22,
  backdrop: "image",
  gradientFrom: "#0ea5e9",
  gradientTo: "#7c3aed",
  gradientAngle: 135,
  bgColor: "#07111f",
  wallpaperPreset: "aurora",
  wallpaperPosition: "center",
  grain: 0,
  liquid: true,
  motion: "fluid",
  iconSet: "line",
  buttonShape: "pill",
  iconWeight: "regular",
  floatingSidebar: false,
  sidebarWidth: 232,
  pinnedRail: false,
  fontFamily: "sans",
  fontColor: "#ffffff",
  fontScale: 16,
  hoverLift: 3,
  hoverScale: 1,
  pressScale: 0.955,
  hoverWobble: 0,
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

export const SOLID_PRESETS = [
  { id: "obsidian", label: "Obsidian", hex: "#07111f" },
  { id: "midnight", label: "Midnight", hex: "#0d1b2a" },
  { id: "ocean", label: "Ocean", hex: "#102337" },
  { id: "forest", label: "Forest", hex: "#10231c" },
  { id: "plum", label: "Plum", hex: "#1c1326" },
  { id: "charcoal", label: "Charcoal", hex: "#16181d" },
  { id: "warm", label: "Warm ink", hex: "#1b1714" },
  { id: "ivory", label: "Ivory", hex: "#e9e4d8" },
] as const;

/** Built-in vector wallpapers shipped in /public/wallpapers. */
export const BUILTIN_WALLPAPERS = [
  { id: "aurora", label: "Aurora", url: "/wallpapers/aurora.svg" },
  { id: "dunes", label: "Dunes", url: "/wallpapers/dunes.svg" },
  { id: "ocean", label: "Ocean", url: "/wallpapers/ocean.svg" },
  { id: "alpine", label: "Alpine", url: "/wallpapers/alpine.svg" },
  { id: "ember", label: "Ember", url: "/wallpapers/ember.svg" },
] as const;

export function wallpaperPresetUrl(id: string): string {
  const preset =
    BUILTIN_WALLPAPERS.find((w) => w.id === id) ?? BUILTIN_WALLPAPERS[0];
  return preset.url;
}

export const WALLPAPER_POSITIONS: {
  id: WallpaperPosition;
  label: string;
}[] = [
  { id: "center", label: "Center" },
  { id: "top", label: "Top" },
  { id: "bottom", label: "Bottom" },
];

export const MOTION_PRESETS: {
  id: MotionPreset;
  label: string;
  blurb: string;
}[] = [
  { id: "off", label: "Off", blurb: "Instant, no motion" },
  { id: "subtle", label: "Subtle", blurb: "Soft fades only" },
  { id: "fluid", label: "Full", blurb: "Spring slides and lifts" },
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
const BACKDROP_IDS: readonly Backdrop[] = [
  "image",
  "color",
  "gradient",
  "custom",
  "preset",
];
const WALLPAPER_IDS: readonly string[] = BUILTIN_WALLPAPERS.map((w) => w.id);
const MOTION_IDS: readonly MotionPreset[] = ["off", "subtle", "fluid", "cinematic"];
const ICON_IDS: readonly IconSetId[] = ["line", "duotone", "filled", "glyph"];
const BUTTON_SHAPE_IDS: readonly ButtonShape[] = ["pill", "rounded", "sharp"];
const ICON_WEIGHT_IDS: readonly IconWeight[] = ["thin", "regular", "bold"];

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function safeNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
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
    backdrop: includes(BACKDROP_IDS, value.backdrop)
      ? value.backdrop
      : "image",
    gradientFrom: safeHex(value.gradientFrom, DEFAULT_APPEARANCE.gradientFrom),
    gradientTo: safeHex(value.gradientTo, DEFAULT_APPEARANCE.gradientTo),
    gradientAngle: clamp(
      Math.round(value.gradientAngle ?? DEFAULT_APPEARANCE.gradientAngle),
      0,
      360
    ),
    bgColor: safeHex(value.bgColor, DEFAULT_APPEARANCE.bgColor),
    wallpaperPreset: includes(WALLPAPER_IDS, value.wallpaperPreset)
      ? value.wallpaperPreset
      : DEFAULT_APPEARANCE.wallpaperPreset,
    wallpaperPosition:
      value.wallpaperPosition === "top" || value.wallpaperPosition === "bottom"
        ? value.wallpaperPosition
        : "center",
    grain: clamp(
      Math.round(safeNumber(value.grain, DEFAULT_APPEARANCE.grain) * 100) / 100,
      0,
      0.9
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
    buttonShape: includes(BUTTON_SHAPE_IDS, value.buttonShape)
      ? value.buttonShape
      : DEFAULT_APPEARANCE.buttonShape,
    iconWeight: includes(ICON_WEIGHT_IDS, value.iconWeight)
      ? value.iconWeight
      : DEFAULT_APPEARANCE.iconWeight,
    floatingSidebar:
      typeof value.floatingSidebar === "boolean"
        ? value.floatingSidebar
        : DEFAULT_APPEARANCE.floatingSidebar,
    sidebarWidth: clamp(
      Math.round(value.sidebarWidth ?? DEFAULT_APPEARANCE.sidebarWidth),
      190,
      420
    ),
    pinnedRail:
      typeof value.pinnedRail === "boolean"
        ? value.pinnedRail
        : DEFAULT_APPEARANCE.pinnedRail,
    fontFamily: FONTS.some((f) => f.id === value.fontFamily)
      ? (value.fontFamily as string)
      : DEFAULT_APPEARANCE.fontFamily,
    fontColor: safeHex(value.fontColor, DEFAULT_APPEARANCE.fontColor),
    fontScale: clamp(
      Math.round(value.fontScale ?? DEFAULT_APPEARANCE.fontScale),
      13,
      20
    ),
    hoverLift: clamp(
      Math.round(safeNumber(value.hoverLift, DEFAULT_APPEARANCE.hoverLift) * 2) / 2,
      0,
      12
    ),
    hoverScale: clamp(
      Math.round(safeNumber(value.hoverScale, DEFAULT_APPEARANCE.hoverScale) * 1000) / 1000,
      1,
      1.08
    ),
    pressScale: clamp(
      Math.round(safeNumber(value.pressScale, DEFAULT_APPEARANCE.pressScale) * 1000) / 1000,
      0.85,
      1
    ),
    hoverWobble: clamp(
      Math.round(safeNumber(value.hoverWobble, DEFAULT_APPEARANCE.hoverWobble) * 2) / 2,
      0,
      6
    ),
  };
}

export function readAppearance(): Appearance {
  const raw = readStoredValue(APPEARANCE_KEY);
  if (!raw) return DEFAULT_APPEARANCE;
  try {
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
  root.style.setProperty("--desk-color", appearance.bgColor);
  root.style.setProperty("--desk-pos", appearance.wallpaperPosition);
  root.style.setProperty(
    "--desk-preset",
    `url("${wallpaperPresetUrl(appearance.wallpaperPreset)}")`
  );
  root.style.setProperty("--desk-grain", String(appearance.grain));
  root.dataset.backdrop = appearance.backdrop;
  root.dataset.liquid = appearance.liquid ? "on" : "off";
  root.dataset.motion = appearance.motion;
  root.dataset.iconSet = appearance.iconSet;
  root.dataset.btn = appearance.buttonShape;
  root.dataset.iconWeight = appearance.iconWeight;
  root.dataset.hoverWobble = appearance.hoverWobble > 0 ? "on" : "off";
  root.style.setProperty("--hover-lift", `${appearance.hoverLift}px`);
  root.style.setProperty("--hover-scale", String(appearance.hoverScale));
  root.style.setProperty("--press-scale", String(appearance.pressScale));
  root.style.setProperty("--hover-wobble", `${appearance.hoverWobble}deg`);

  const font = FONTS.find((f) => f.id === appearance.fontFamily) ?? FONTS[0];
  root.style.setProperty("--app-font", font.stack);
  root.style.setProperty("--app-fg", appearance.fontColor);
  root.style.fontSize = `${appearance.fontScale}px`;
}

/** Install the resolved custom wallpaper URL on the root element. */
export function applyCustomWallpaper(url: string | null) {
  const root = document.documentElement;
  if (!url) {
    root.style.removeProperty("--desk-custom");
    return;
  }
  const image = url.replace(/"/g, "%22");
  root.style.setProperty("--desk-custom", `url("${image}")`);
}

export function persistAppearance(appearance: Appearance) {
  writeStoredValue(APPEARANCE_KEY, JSON.stringify(appearance));
  applyAppearance(appearance);
}
