import { describe, expect, it } from "vitest";
import {
  checkOffEntry,
  parseUnselected,
  raisesMedal,
  unselectedKey,
  withSelected,
} from "./check-off";
import { LEGACY_MEDAL_KEY, NO_ENTRY, type MedalEntry } from "./medals";

const TARGETS = [10, 100, 1000, 10000];
const count = (progress: number): MedalEntry => ({ progress, tier: null });

describe("checkOffEntry", () => {
  it("is a tier for most medals, and a level for Legacy 50", () => {
    expect(checkOffEntry("JOGGER", { tier: "GOLD" })).toEqual({ progress: null, tier: "GOLD" });
    expect(checkOffEntry("JOGGER", {})).toBeNull();
    expect(checkOffEntry("JOGGER", { tier: "GOLD", level: 45 })).toBeNull();
    expect(checkOffEntry(LEGACY_MEDAL_KEY, { level: 45 })).toEqual(count(45));
    expect(checkOffEntry(LEGACY_MEDAL_KEY, { level: 40 })).toBeNull();
    expect(checkOffEntry(LEGACY_MEDAL_KEY, { level: 45, tier: "PLATINUM" })).toBeNull();
    expect(checkOffEntry(LEGACY_MEDAL_KEY, {})).toBeNull();
  });
});

describe("raisesMedal", () => {
  const gold = checkOffEntry("JOGGER", { tier: "GOLD" })!;

  it("raises only accounts below the tier, by count or by tier", () => {
    expect(raisesMedal(TARGETS, NO_ENTRY, gold)).toBe(true);
    expect(raisesMedal(TARGETS, count(999), gold)).toBe(true);
    expect(raisesMedal(TARGETS, count(1000), gold)).toBe(false);
    expect(raisesMedal(TARGETS, count(20_000), gold)).toBe(false);
    expect(raisesMedal(TARGETS, { progress: null, tier: "SILVER" }, gold)).toBe(true);
    expect(raisesMedal(TARGETS, { progress: null, tier: "GOLD" }, gold)).toBe(false);
    expect(raisesMedal(TARGETS, { progress: null, tier: "PLATINUM" }, gold)).toBe(false);
  });

  it("goes by the level on Legacy 50", () => {
    const legacy = [41, 41, 41, 41];
    expect(raisesMedal(legacy, NO_ENTRY, count(45))).toBe(true);
    expect(raisesMedal(legacy, count(44), count(45))).toBe(true);
    expect(raisesMedal(legacy, count(45), count(45))).toBe(false);
    expect(raisesMedal(legacy, count(50), count(45))).toBe(false);
  });
});

describe("unselected accounts", () => {
  it("are kept per page, and anything unreadable is none", () => {
    expect(unselectedKey("medals")).not.toBe(unselectedKey("risingstar"));
    expect(parseUnselected('["a","b"]')).toEqual(new Set(["a", "b"]));
    for (const bad of [null, "", "nope", "{}", "3", "null"]) {
      expect(parseUnselected(bad)).toEqual(new Set());
    }
    expect(parseUnselected('["a",1,null]')).toEqual(new Set(["a"]));
  });

  it("change only for the accounts given", () => {
    // "hidden" isn't listed (a hidden bulk account, say): Select All leaves it unselected.
    const was = new Set(["hidden", "a"]);
    expect(withSelected(was, ["a", "b"], true)).toEqual(new Set(["hidden"]));
    expect(withSelected(was, ["b"], false)).toEqual(new Set(["hidden", "a", "b"]));
    expect(was).toEqual(new Set(["hidden", "a"]));
  });
});
