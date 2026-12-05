// The color theme, chosen per device on the Settings page and kept in localStorage. The root
// layout's inline script applies it (as data-theme on <html>) before the first paint. Colors live
// in src/brand.ts and src/app/globals.css.

/** In the order the Settings page shows them. "light" and "dark" are Celadon and Forest (their
 * ids predate the other themes, and devices have them saved). */
export const THEMES = [
  "system",
  "light",
  "dark",
  "frost",
  "seafoam",
  "sky",
  "midnight",
  "charcoal",
  "royal",
] as const;
export type Theme = (typeof THEMES)[number];
/** Every theme but System, which borrows Celadon's or Forest's colors. */
export type PaletteTheme = Exclude<Theme, "system">;

/** New visitors get Celadon, whatever their system setting. */
export const DEFAULT_THEME: Theme = "light";
export const THEME_STORAGE_KEY = "celadon.theme";

export const THEME_LABELS: Record<Theme, string> = {
  system: "System",
  light: "Celadon",
  dark: "Forest",
  frost: "Frost",
  seafoam: "Seafoam",
  sky: "Sky",
  midnight: "Midnight",
  charcoal: "Charcoal",
  royal: "Royal",
};

/** A saved theme, or the default for anything missing or unknown. */
export function parseTheme(value: string | null | undefined): Theme {
  return THEMES.find((theme) => theme === value) ?? DEFAULT_THEME;
}

/** Runs in <head> before anything is painted: applies the saved theme. */
export const THEME_SCRIPT =
  `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});` +
  `if(${JSON.stringify(THEMES)}.indexOf(t)>=0)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
