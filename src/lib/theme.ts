// Light / dark / system theme, chosen per device in the account menu and kept in localStorage.
// The root layout's inline script applies it (as data-theme on <html>) before the first paint.

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** New visitors get light mode, whatever their system setting. */
export const DEFAULT_THEME: Theme = "light";
export const THEME_STORAGE_KEY = "celadon.theme";

export const THEME_LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

/** A saved theme, or the default for anything missing or unknown. */
export function parseTheme(value: string | null | undefined): Theme {
  return THEMES.find((theme) => theme === value) ?? DEFAULT_THEME;
}

/** Runs in <head> before anything is painted: applies the saved theme. */
export const THEME_SCRIPT =
  `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});` +
  `if(${JSON.stringify(THEMES)}.indexOf(t)>=0)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
