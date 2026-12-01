import { describe, expect, it } from "vitest";
import { BRAND, SURFACES } from "./brand";
import { contrastRatio } from "./lib/contrast";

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
    expect(contrastRatio(BRAND.primaryText, SURFACES.light.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(Object.entries(SURFACES))("text is readable in %s mode", (_scheme, s) => {
    for (const text of [s.foreground, s.muted, s.brandText, s.blueText, s.goldText, s.dangerText]) {
      for (const behind of [s.background, s.surface, s.field])
        expect(contrastRatio(text, behind)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(s.button.fill, s.button.text)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(s.button.hover, s.button.text)).toBeGreaterThanOrEqual(4.5);
  });
});
