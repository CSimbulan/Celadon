import { describe, expect, it } from "vitest";
import { hexToHsl, hslToHex, normalizeHex } from "./color";

describe("color", () => {
  it("reads hex in any case, with or without #", () => {
    expect(normalizeHex("3B82F6")).toBe("#3b82f6");
    expect(normalizeHex(" #abcdef ")).toBe("#abcdef");
    expect(normalizeHex("#abc")).toBeNull();
    expect(normalizeHex("blue")).toBeNull();
  });

  it("converts known colors", () => {
    expect(hexToHsl("#ff0000")).toEqual({ h: 0, s: 100, l: 50 });
    expect(hexToHsl("#ffffff")).toEqual({ h: 0, s: 0, l: 100 });
    expect(hexToHsl("#000000")).toEqual({ h: 0, s: 0, l: 0 });
    expect(hslToHex({ h: 120, s: 100, l: 25 })).toBe("#008000");
    expect(hslToHex({ h: 240, s: 100, l: 50 })).toBe("#0000ff");
    expect(hslToHex({ h: 360, s: 100, l: 50 })).toBe("#ff0000");
  });

  it("round-trips within a step of rounding", () => {
    for (const hex of ["#2563eb", "#f59e0b", "#d4af37", "#6b7280", "#be123c"]) {
      const back = hslToHex(hexToHsl(hex));
      const channels = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      channels(back).forEach((v, i) =>
        expect(Math.abs(v - channels(hex)[i]!)).toBeLessThanOrEqual(3),
      );
    }
  });
});
