"use client";

import { useEffect, useState } from "react";
import { DEFAULT_THEME, parseTheme, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

function apply(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

/** Applies the theme saved on this device to <html>, as the root layout's inline script does. */
export function applySavedTheme() {
  try {
    apply(parseTheme(localStorage.getItem(THEME_STORAGE_KEY)));
  } catch {
    // Blocked storage: whatever is on <html> stays.
  }
}

/**
 * The theme chosen on this device. The root layout's inline script has already applied it before
 * the first paint; this reads it back and lets the account menu change it (in every open tab).
 */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setThemeState] = useState<Theme>(DEFAULT_THEME);
  useEffect(() => {
    // Read after mounting, so the server render and the first browser render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(parseTheme(document.documentElement.getAttribute("data-theme")));
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next = parseTheme(event.newValue);
      apply(next);
      setThemeState(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const setTheme = (next: Theme) => {
    apply(next);
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Not saved (private window or blocked storage); it still applies until the page reloads.
    }
  };
  return [theme, setTheme];
}
