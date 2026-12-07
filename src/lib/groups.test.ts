import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_PALETTES } from "../brand";
import { contrastRatio } from "./contrast";
import {
  cleanTags,
  GROUP_COLOR_INFO,
  groupColor,
  groupRuns,
  GROUP_TINT_PERCENT,
  groupsInOrder,
  sortGroups,
  TEAM_GROUP_COLORS,
} from "./groups";
import { planInsertMany } from "./position";

/** `color-mix(in oklab, a pct%, b)`, as the browser draws a group's box over the page. */
function mixOklab(a: string, b: string, pct: number): string {
  const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const fromLin = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const [A, B] = [lab(a), lab(b)];
  const [L, aa, bb] = A.map((v, i) => v * (pct / 100) + B[i] * (1 - pct / 100));
  const l = (L + 0.3963377774 * aa + 0.2158037573 * bb) ** 3;
  const m = (L - 0.1055613458 * aa - 0.0638541728 * bb) ** 3;
  const s = (L - 0.0894841775 * aa - 1.291485548 * bb) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return (
    "#" +
    rgb
      .map((c) => Math.round(Math.min(1, Math.max(0, fromLin(c))) * 255))
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

describe("group colors", () => {
  it("keep 4.5:1 contrast between the label and its text", () => {
    for (const info of [...Object.values(GROUP_COLOR_INFO), ...Object.values(TEAM_GROUP_COLORS)]) {
      expect(contrastRatio(info.background, info.text), info.label).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("mix the box colors with the page at GROUP_TINT_PERCENT, like Groups.tsx", () => {
    const source = readFileSync(
      new URL("../client/components/Groups.tsx", import.meta.url),
      "utf8",
    );
    expect(source.match(/var\(--group-tint-(?:light|dark)\)_(\d+)%/g)).toEqual([
      `var(--group-tint-light)_${GROUP_TINT_PERCENT}%`,
      `var(--group-tint-dark)_${GROUP_TINT_PERCENT}%`,
    ]);
    expect(mixOklab("#123456", "#ffffff", 100)).toBe("#123456");
    expect(mixOklab("#123456", "#ffffff", 0)).toBe("#ffffff");
  });

  it("keep every theme's text at 4.5:1 on the box and row colors", () => {
    const colors = [...Object.values(GROUP_COLOR_INFO), ...Object.values(TEAM_GROUP_COLORS)];
    for (const [theme, p] of Object.entries(THEME_PALETTES)) {
      for (const info of colors) {
        const bg = mixOklab(info.tint[p.scheme], p.background, GROUP_TINT_PERCENT);
        for (const text of [
          p.foreground,
          p.muted,
          p.brandText,
          p.blueText,
          p.goldText,
          p.dangerText,
        ]) {
          expect(contrastRatio(text, bg), `${theme} ${info.label} ${text}`).toBeGreaterThanOrEqual(
            4.5,
          );
        }
      }
    }
  });

  it("use the picked color, else the shared team's, else neutral", () => {
    const mystic = { team: "MYSTIC" as const };
    const valor = { team: "VALOR" as const };
    const none = { team: "NONE" as const };
    expect(groupColor({ color: "PINK" }, [mystic])).toBe(GROUP_COLOR_INFO.PINK);
    expect(groupColor({ color: null }, [mystic, mystic])).toBe(TEAM_GROUP_COLORS.MYSTIC);
    expect(groupColor({ color: null }, [mystic, valor])).toBeNull();
    expect(groupColor({ color: null }, [none, none])).toBeNull();
    expect(groupColor({ color: null }, [])).toBeNull();
  });
});

describe("cleanTags", () => {
  it("trims, drops blanks and case-insensitive duplicates", () => {
    expect(cleanTags([" Raids ", "raids", "", "  ", "Alts"])).toEqual(["Raids", "Alts"]);
  });
});

describe("sortGroups", () => {
  it("puts favorites first, then sorts by name", () => {
    const groups = [
      { name: "b", favorite: false },
      { name: "Z", favorite: true },
      { name: "a", favorite: false },
    ];
    expect(sortGroups(groups).map((g) => g.name)).toEqual(["Z", "a", "b"]);
  });
});

describe("groupRuns", () => {
  const acc = (id: string, groupId: string | null = null) => ({ id, groupId });

  it("joins consecutive accounts of one group and keeps the rest single", () => {
    const runs = groupRuns([
      acc("a", "g1"),
      acc("b", "g1"),
      acc("c"),
      acc("d", "g1"),
      acc("e", "g2"),
    ]);
    expect(runs.map((r) => [r.kind, r.id, r.accounts.map((a) => a.id)])).toEqual([
      ["group", "run:a", ["a", "b"]],
      ["single", "c", ["c"]],
      ["group", "run:d", ["d"]],
      ["group", "run:e", ["e"]],
    ]);
  });

  it("ignores groups that aren't known", () => {
    const runs = groupRuns([acc("a", "gone"), acc("b", "gone")], new Set(["g1"]));
    expect(runs.map((r) => r.kind)).toEqual(["single", "single"]);
  });
});

describe("planInsertMany", () => {
  const items = (positions: string[]) =>
    positions.map((position, i) => ({ id: `i${i}`, position }));

  it("returns increasing keys between the neighbours", () => {
    const plan = planInsertMany(items(["a0", "a1"]), 1, 3);
    expect(plan.rebalance).toEqual([]);
    expect(plan.positions).toHaveLength(3);
    expect([...plan.positions].sort()).toEqual(plan.positions);
    expect(plan.positions[0] > "a0" && plan.positions[2] < "a1").toBe(true);
  });

  it("renumbers everything when keys collide", () => {
    const plan = planInsertMany(items(["a0", "a0"]), 1, 2);
    const all = [plan.rebalance[0].position, ...plan.positions, plan.rebalance[1].position];
    expect(new Set(all).size).toBe(4);
    expect([...all].sort()).toEqual(all);
  });
});

describe("groupsInOrder", () => {
  const groups = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

  it("orders groups by their first account, then groups with no accounts", () => {
    const accounts = [
      { groupId: null },
      { groupId: "c" },
      { groupId: "a" },
      { groupId: "c" },
      { groupId: "gone" },
    ];
    expect(groupsInOrder(groups, accounts).map((g) => g.id)).toEqual(["c", "a", "b", "d"]);
  });

  it("keeps the given order when no account is in a group", () => {
    expect(groupsInOrder(groups, [{ groupId: null }]).map((g) => g.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });
});
