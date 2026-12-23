import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BRAND,
  LANDING_GLOW,
  LANDING_GRADIENT,
  LANDING_PALETTE,
  THEME_PALETTES,
  themeVariables,
} from "./brand";
import { contrastRatio } from "./lib/contrast";
import { THEMES } from "./lib/theme";

const PALETTES = Object.entries(THEME_PALETTES);

describe("brand colors", () => {
  it.each([
    ["deep celadon green", BRAND.primary, BRAND.onPrimary],
    ["deep celadon green hover", BRAND.primaryHover, BRAND.onPrimary],
    ["celadon blue", BRAND.blue, BRAND.onBlue],
    ["celadon blue hover", BRAND.blueHover, BRAND.onBlue],
    ["gold", BRAND.gold, BRAND.onGold],
  ])("%s keeps its text at 4.5:1 or more", (_name, color, text) => {
    expect(contrastRatio(color, text)).toBeGreaterThanOrEqual(4.5);
  });

  it("brand text in emails is readable on the light surface", () => {
    expect(contrastRatio(BRAND.primaryText, THEME_PALETTES.light.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("has colors for every theme but System", () => {
    expect(Object.keys(THEME_PALETTES).sort()).toEqual(THEMES.filter((t) => t !== "system").sort());
  });

  it.each([...PALETTES, ["landing page", LANDING_PALETTE] as const])(
    "text is readable in the %s theme",
    (_theme, p) => {
      for (const text of [
        p.foreground,
        p.muted,
        p.brandText,
        p.blueText,
        p.goldText,
        p.dangerText,
      ]) {
        for (const behind of [p.background, p.surface, p.field])
          expect(contrastRatio(text, behind)).toBeGreaterThanOrEqual(4.5);
      }
      for (const button of [p.button, p.save]) {
        expect(contrastRatio(button.fill, button.text)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(button.hover, button.text)).toBeGreaterThanOrEqual(4.5);
      }
      // A solid highlight (light themes) sits behind menu text; dark themes use a faint wash.
      if (p.highlight.startsWith("#"))
        expect(contrastRatio(p.highlight, p.foreground)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe("landing page", () => {
  it.each([...LANDING_GRADIENT, LANDING_GLOW])("text is readable on its %s", (behind) => {
    const { foreground, muted, brandText } = LANDING_PALETTE;
    for (const text of [foreground, muted, brandText])
      expect(contrastRatio(text, behind)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("globals.css", () => {
  // Comments dropped, so their commas and braces don't count as selectors.
  const css = readFileSync(join(__dirname, "app", "globals.css"), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );

  /** The declarations of the block whose selector list includes `selector`. */
  function block(selector: string): Record<string, string> {
    const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const found = blocks.find(([, selectors]) =>
      selectors!.split(",").some((s) => s.trim() === selector),
    );
    if (!found) throw new Error(`No block for ${selector}`);
    return Object.fromEntries(
      [...found[2]!.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
    );
  }

  it.each(PALETTES)("has the %s theme's colors", (theme, p) => {
    expect(block(`:root[data-theme="${theme}"]`)).toEqual(themeVariables(p));
  });

  it("has the landing page's colors", () => {
    expect(block(":root:has([data-landing])")).toEqual(themeVariables(LANDING_PALETTE));
  });

  it("uses Celadon by default and Forest for System on a dark device", () => {
    expect(block(":root")).toEqual(themeVariables(THEME_PALETTES.light));
    const system = /@media \(prefers-color-scheme: dark\) \{\s*:root\[data-theme="system"\]/;
    expect(css).toMatch(system);
    expect(block(`:root[data-theme="system"]`)).toEqual(themeVariables(THEME_PALETTES.dark));
  });

  it("turns on dark: classes for exactly the dark themes", () => {
    const variant = /@custom-variant dark \{\s*&:where\(([^)]*)\)/.exec(css)![1]!;
    const listed = [...variant.matchAll(/\[data-theme="(\w+)"\],?\s*(?!\*)/g)].map((m) => m[1]);
    const dark = PALETTES.filter(([, p]) => p.scheme === "dark").map(([theme]) => theme);
    expect([...new Set(listed)].sort()).toEqual(dark.sort());
    for (const theme of dark) expect(variant).toContain(`[data-theme="${theme}"] *`);
  });
});
