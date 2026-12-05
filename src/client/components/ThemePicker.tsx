"use client";

import { Check } from "lucide-react";
import { BRAND, THEME_PALETTES, type ThemePalette } from "@/brand";
import { useTheme } from "@/client/theme";
import { THEME_LABELS, THEMES, type Theme } from "@/lib/theme";

/** A tiny page in the theme's colors: a card on the page with a main button, a save button and a
 * gold dot. */
function Preview({ palette, className = "" }: { palette: ThemePalette; className?: string }) {
  return (
    <div className={`p-2 ${className}`} style={{ backgroundColor: palette.background }}>
      <div
        className="flex flex-col gap-1.5 rounded-md border p-2"
        style={{ backgroundColor: palette.surface, borderColor: palette.border }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="h-1.5 w-10 rounded-full"
            style={{ backgroundColor: palette.foreground }}
          />
          <span
            className="ml-auto size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: BRAND.gold }}
          />
        </div>
        <span className="h-1.5 w-14 rounded-full" style={{ backgroundColor: palette.muted }} />
        <div className="flex gap-1.5">
          <span className="h-3.5 w-8 rounded" style={{ backgroundColor: palette.button.fill }} />
          <span className="h-3.5 w-8 rounded" style={{ backgroundColor: palette.save.fill }} />
        </div>
      </div>
    </div>
  );
}

/** Each theme's preview. System shows Celadon and Forest side by side. */
function ThemePreview({ theme }: { theme: Theme }) {
  if (theme !== "system") return <Preview palette={THEME_PALETTES[theme]} />;
  return (
    <div className="grid grid-cols-2">
      <Preview palette={THEME_PALETTES.light} className="pr-1" />
      <Preview palette={THEME_PALETTES.dark} className="pl-1" />
    </div>
  );
}

/** The Settings page's theme choice: a card per theme, applied at once and saved on this device. */
export function ThemePicker() {
  const [theme, setTheme] = useTheme();
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <p className="text-muted mb-4 text-sm">
        Saved on this device. System follows your device&apos;s light or dark setting.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {THEMES.map((option) => {
          const checked = option === theme;
          return (
            <label
              key={option}
              className={
                "has-focus-visible:outline-brand-text relative cursor-pointer overflow-hidden rounded-lg border-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 " +
                (checked ? "border-brand-text" : "border-border hover:border-muted")
              }
            >
              <input
                type="radio"
                name="theme"
                value={option}
                checked={checked}
                onChange={() => setTheme(option)}
                className="sr-only"
              />
              <ThemePreview theme={option} />
              <span className="bg-field flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium">
                {THEME_LABELS[option]}
                {checked && <Check size={16} aria-hidden className="text-brand-text ml-auto" />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
