import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { MEDAL_IMAGE_KEYS, medalImage } from "./game-images";
import {
  BUILT_IN_MEDALS,
  customMedalSchema,
  entryTier,
  MEDAL_TIERS,
  nextTier,
  NO_ENTRY,
  parseProgress,
  progressProblem,
  targetsSchema,
  TIER_INFO,
  tierOf,
} from "./medals";

describe("medals", () => {
  it("has unique keys and rising targets for every built-in medal", () => {
    expect(new Set(BUILT_IN_MEDALS.map((m) => m.key)).size).toBe(BUILT_IN_MEDALS.length);
    for (const m of BUILT_IN_MEDALS) expect(targetsSchema.safeParse(m.targets).success).toBe(true);
    expect(BUILT_IN_MEDALS.filter((m) => m.category === "TYPE")).toHaveLength(18);
  });

  it.each(MEDAL_TIERS)("%s keeps its text at 4.5:1 or more", (tier) => {
    expect(contrastRatio(TIER_INFO[tier].background, TIER_INFO[tier].text)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("works out the tier and the way to the next one", () => {
    const targets = [10, 100, 1000, 10000];
    expect(tierOf(targets, 0)).toBeNull();
    expect(tierOf(targets, 10)).toBe("BRONZE");
    expect(tierOf(targets, 999)).toBe("SILVER");
    expect(tierOf(targets, 10000)).toBe("PLATINUM");
    expect(nextTier(targets, 5)).toEqual({ tier: "BRONZE", target: 10, fraction: 0.5 });
    expect(nextTier(targets, 550)).toEqual({ tier: "GOLD", target: 1000, fraction: 0.5 });
    expect(nextTier(targets, 20000)).toBeNull();
  });

  it("has a picture for every built-in medal, and none for one's own", () => {
    for (const m of BUILT_IN_MEDALS) expect(MEDAL_IMAGE_KEYS.has(m.key), m.key).toBe(true);
    expect(MEDAL_IMAGE_KEYS.size).toBe(BUILT_IN_MEDALS.length);
    expect(medalImage("TYPE_STEEL", "GOLD", 40)).toMatch(
      /\/Pokemon-Go-Assets\/medals\/rail-staff-gold\.png$/,
    );
    expect(medalImage("JOGGER", null, 40)).toMatch(/\/jogger-none\.png$/);
    expect(medalImage("custom-123", "GOLD", 40)).toBeNull();
  });

  it("takes an entry's tier from its count, else the tier picked", () => {
    const targets = [10, 100, 1000, 10000];
    expect(entryTier(targets, { progress: 150, tier: null })).toBe("SILVER");
    expect(entryTier(targets, { progress: 5, tier: "GOLD" })).toBeNull();
    expect(entryTier(targets, { progress: null, tier: "GOLD" })).toBe("GOLD");
    expect(entryTier(targets, NO_ENTRY)).toBeNull();
  });

  it("reads a typed count", () => {
    expect(parseProgress("1,234")).toBe(1234);
    expect(parseProgress(" 12 345 ")).toBe(12345);
    expect(parseProgress("")).toBe(0);
    expect(parseProgress("abc")).toBeNaN();
    expect(progressProblem("1,234")).toBeNull();
    expect(progressProblem("")).toBeNull();
    expect(progressProblem("-3")).toBe("Can't be negative");
    expect(progressProblem("1.5")).toBe("Use a whole number");
    expect(progressProblem("2,000,000,000")).toBe("That's too big");
    expect(progressProblem("abc")).not.toBeNull();
  });

  it("checks a medal of one's own", () => {
    const ok = { name: " Shiny Hunter ", description: "", targets: [1, 10, 100, 500] };
    expect(customMedalSchema.parse(ok).name).toBe("Shiny Hunter");
    for (const targets of [
      [1, 10, 100],
      [1, 10, 10, 500],
      [0, 10, 100, 500],
      [1, 10, 100, 1.5],
    ])
      expect(customMedalSchema.safeParse({ ...ok, targets }).success).toBe(false);
    expect(customMedalSchema.safeParse({ ...ok, name: "  " }).success).toBe(false);
  });
});
