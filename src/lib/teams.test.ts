import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { TEAM_INFO, TEAMS } from "./teams";
import { BRAND } from "../brand";

describe("colors", () => {
  it("measures contrast like WCAG", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });

  it.each(TEAMS)("keeps %s chip text readable", (team) => {
    const { background, text } = TEAM_INFO[team];
    expect(contrastRatio(background, text)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps white text readable on the brand colors", () => {
    expect(contrastRatio(BRAND.primary, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(BRAND.primaryHover, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});
