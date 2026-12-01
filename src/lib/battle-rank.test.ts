import { describe, expect, it } from "vitest";
import { ivPercent, ivRank, levelRank, percentRank } from "./battle-rank";

describe("battle ranks", () => {
  it("ranks levels", () => {
    expect(levelRank(51)).toBe("gold");
    expect(levelRank(50)).toBe("gold");
    expect(levelRank(49.5)).toBe("purple");
    expect(levelRank(40.5)).toBe("purple");
    expect(levelRank(40)).toBe("blue");
    expect(levelRank(39.5)).toBe("plain");
    expect(levelRank(null)).toBe("plain");
  });

  it("works out the IV percent, rounded", () => {
    expect(ivPercent(15, 13, 15)).toBe(96);
    expect(ivPercent(15, 15, 15)).toBe(100);
    expect(ivPercent(0, 0, 0)).toBe(0);
    expect(ivPercent(15, null, 15)).toBeNull();
  });

  it("ranks every IV total's percent", () => {
    const rankOfTotal = (total: number) => percentRank(ivPercent(15, 15, total - 30));
    expect(rankOfTotal(45)).toBe("gold"); // 100%
    expect(rankOfTotal(44)).toBe("purple"); // 98%
    expect(rankOfTotal(43)).toBe("blue"); // 96%
    expect(rankOfTotal(42)).toBe("blue"); // 93%
    expect(rankOfTotal(41)).toBe("orange"); // 91%
    expect(rankOfTotal(40)).toBe("plain"); // 89%
    expect(percentRank(null)).toBe("plain");
  });

  it("ranks single IVs", () => {
    expect(ivRank(15)).toBe("gold");
    expect(ivRank(14)).toBe("purple");
    expect(ivRank(13)).toBe("blue");
    expect(ivRank(12)).toBe("plain");
    expect(ivRank(null)).toBe("plain");
  });
});
