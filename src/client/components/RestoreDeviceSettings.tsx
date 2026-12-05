"use client";

import { useEffect } from "react";
import { applySavedTheme } from "@/client/theme";
import { applySideNav, parseSideNav, SIDE_NAV_KEY } from "@/lib/side-nav";

/**
 * Puts this device's theme and side nav marks back on <html> when the root layout mounts.
 *
 * The inline scripts in <head> set them before the first paint. But if React ever rebuilds the page
 * in the browser (for example after a hydration error), it clears every attribute on <html> and
 * sets only the layout's own (the default theme), which would drop dark mode and reopen a closed
 * side nav until the next reload. On a normal load this changes nothing. It sits first in <body>,
 * so it runs before the page's own effects read the theme back.
 */
export function RestoreDeviceSettings() {
  useEffect(() => {
    applySavedTheme();
    try {
      applySideNav(parseSideNav(localStorage.getItem(SIDE_NAV_KEY)), document.documentElement);
    } catch {
      // Blocked storage: keep what's there.
    }
  }, []);
  return null;
}
