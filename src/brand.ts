// Celadon's theme colors. Keep in step with the tokens in src/app/globals.css (checked by
// src/brand.test.ts, which also checks every text color's contrast).
import type { PaletteTheme } from "./lib/theme";

export const BRAND = {
  name: "Celadon",
  /** The celadon green (#ACE1AF): the light page, dark-mode main buttons and badges. */
  celadon: "#ace1af",
  /** Deep celadon green behind white text (light-mode main buttons, emails, the logo tile). */
  primary: "#2c6e5a",
  primaryHover: "#245c4b",
  onPrimary: "#ffffff",
  /** Brand-colored text on the surface color (email heading). */
  primaryText: "#123d30",
  /** Celadon blue behind dark text (dialog save buttons in the celadon themes). */
  blue: "#a3d5e4",
  blueHover: "#8ccbdf",
  onBlue: "#0f2a36",
  /** Gold accents (lucky friends, the active tab's gradient), the same in every theme, with dark
   * text on top (never white). */
  gold: "#d4af37",
  onGold: "#2a1f00",
} as const;

/** A fill, its hover and the text on it. */
type ButtonColors = { fill: string; hover: string; text: string };

export type ThemePalette = {
  /** Dark themes turn on Tailwind's `dark:` classes (the dark variant in globals.css). */
  scheme: "light" | "dark";
  /** The page. */
  background: string;
  /** Everything on the page: top bar, tables, cards, dialogs, menus, dropdown lists. */
  surface: string;
  /** Text boxes. */
  field: string;
  foreground: string;
  muted: string;
  border: string;
  /** Main buttons (`bg-brand`). */
  button: ButtonColors;
  /** Colored text and focus outlines, each 4.5:1 or more on the page, surface and fields. */
  brandText: string;
  blueText: string;
  goldText: string;
  dangerText: string;
  /** The highlighted item in menus and open dropdown lists. */
  highlight: string;
  /** Dialog save buttons and selected switches (`bg-celadon-blue`, `text-on-blue`). */
  save: ButtonColors;
};

const CELADON_SAVE: ButtonColors = { fill: "#a3d5e4", hover: "#8ccbdf", text: "#0f2a36" };
/** The light celadon themes' text colors. */
const LIGHT_TEXT = {
  foreground: "#13201c",
  muted: "#2c3d36",
  brandText: "#123d30",
  blueText: "#0f3b50",
  goldText: "#463504",
  dangerText: "#701a1a",
};
const DEEP_GREEN: ButtonColors = { fill: "#2c6e5a", hover: "#245c4b", text: "#ffffff" };

/** Every theme's colors (System uses Celadon, or Forest while the device is dark). */
export const THEME_PALETTES: Record<PaletteTheme, ThemePalette> = {
  // Celadon page, sage surfaces, white text boxes.
  light: {
    scheme: "light",
    background: "#ace1af",
    surface: "#8cb88e",
    field: "#ffffff",
    ...LIGHT_TEXT,
    border: "#5d8a60",
    button: DEEP_GREEN,
    highlight: "#a3d5e4",
    save: CELADON_SAVE,
  },
  // A dark celadon page; the surfaces a step darker; pale celadon main buttons.
  dark: {
    scheme: "dark",
    background: "#173229",
    surface: "#10211c",
    field: "#10211c",
    foreground: "#e5efeb",
    muted: "#a8bcb4",
    border: "#2a4a40",
    button: { fill: "#ace1af", hover: "#94d398", text: "#14301f" },
    brandText: "#ace1af",
    blueText: "#a3d5e4",
    goldText: "#e3c46a",
    dangerText: "#fca5a5",
    highlight: "rgb(163 213 228 / 0.2)",
    save: CELADON_SAVE,
  },
  // White page, celadon surfaces.
  frost: {
    scheme: "light",
    background: "#ffffff",
    surface: "#ace1af",
    field: "#ffffff",
    ...LIGHT_TEXT,
    border: "#7cb57f",
    button: DEEP_GREEN,
    highlight: "#a3d5e4",
    save: CELADON_SAVE,
  },
  // Light blue page, celadon surfaces.
  seafoam: {
    scheme: "light",
    background: "#cde8f0",
    surface: "#ace1af",
    field: "#ffffff",
    ...LIGHT_TEXT,
    border: "#7cb57f",
    button: DEEP_GREEN,
    highlight: "#cde8f0",
    save: { fill: "#7cc0d8", hover: "#66b4cf", text: "#0f2a36" },
  },
  // White page, light blue surfaces, deep blue main buttons.
  sky: {
    scheme: "light",
    background: "#ffffff",
    surface: "#cfe8f3",
    field: "#ffffff",
    foreground: "#10202b",
    muted: "#34495a",
    border: "#9cc4d6",
    button: { fill: "#1f5f86", hover: "#194f70", text: "#ffffff" },
    brandText: "#164a6b",
    blueText: "#0f3b50",
    goldText: "#463504",
    dangerText: "#701a1a",
    highlight: "#ffffff",
    save: { fill: "#7cc0d8", hover: "#66b4cf", text: "#0f2a36" },
  },
  // Dark blue page, darker blue surfaces, pale blue main buttons.
  midnight: {
    scheme: "dark",
    background: "#0f1e33",
    surface: "#0a1628",
    field: "#0a1628",
    foreground: "#e3ecf7",
    muted: "#a3b4c9",
    border: "#22385a",
    button: { fill: "#8ec5ff", hover: "#74b6ff", text: "#0a1d33" },
    brandText: "#8ec5ff",
    blueText: "#a3d5e4",
    goldText: "#e3c46a",
    dangerText: "#fca5a5",
    highlight: "rgb(142 197 255 / 0.18)",
    save: CELADON_SAVE,
  },
  // Gray page, near-black surfaces, light gray main buttons.
  charcoal: {
    scheme: "dark",
    background: "#262626",
    surface: "#121212",
    field: "#121212",
    foreground: "#ededed",
    muted: "#a3a3a3",
    border: "#3a3a3a",
    button: { fill: "#e5e5e5", hover: "#d4d4d4", text: "#171717" },
    brandText: "#e5e5e5",
    blueText: "#a3d5e4",
    goldText: "#e3c46a",
    dangerText: "#fca5a5",
    highlight: "rgb(255 255 255 / 0.1)",
    save: { fill: "#9db4c0", hover: "#8aa5b3", text: "#111a1f" },
  },
  // Navy page and surfaces, gold main buttons and brand text.
  royal: {
    scheme: "dark",
    background: "#12224a",
    surface: "#0c1836",
    field: "#0c1836",
    foreground: "#eef2fb",
    muted: "#aab6d3",
    border: "#2a3d6e",
    button: { fill: "#d4af37", hover: "#c39f2c", text: "#1d1600" },
    brandText: "#e3c46a",
    blueText: "#a8c8f5",
    goldText: "#e3c46a",
    dangerText: "#fca5a5",
    highlight: "rgb(212 175 55 / 0.2)",
    save: { fill: "#a8c8f5", hover: "#8fb7ef", text: "#0c1836" },
  },
};

/**
 * The landing page's colors, whatever theme is saved on the device: Forest's, on a darker page with
 * brighter text. globals.css sets them on <html> while the page is showing (`data-landing`).
 */
export const LANDING_PALETTE: ThemePalette = {
  ...THEME_PALETTES.dark,
  background: "#0f241e",
  surface: "#1d4438",
  field: "#10211c",
  foreground: "#f3fbf4",
  muted: "#c5dccb",
  border: "#2f5d4e",
};

/** The landing page's backdrop: a gradient from its dark left to its teal right, and a glow behind
 * the screenshots. Text sits on all of them. */
export const LANDING_GRADIENT = ["#0c211b", "#17392f", "#1f5a55", "#245f70"] as const;
export const LANDING_GLOW = "#226252";

/** The CSS custom properties a theme sets on <html> (as written in globals.css). */
export function themeVariables(p: ThemePalette): Record<string, string> {
  return {
    "--background": p.background,
    "--foreground": p.foreground,
    "--surface": p.surface,
    "--field": p.field,
    "--muted": p.muted,
    "--border": p.border,
    "--brand": p.button.fill,
    "--brand-hover": p.button.hover,
    "--on-brand": p.button.text,
    "--brand-text": p.brandText,
    "--blue-text": p.blueText,
    "--gold-text": p.goldText,
    "--danger-text": p.dangerText,
    "--highlight": p.highlight,
    "--save": p.save.fill,
    "--save-hover": p.save.hover,
    "--on-save": p.save.text,
    "color-scheme": p.scheme,
  };
}
