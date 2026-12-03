import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import {
  cleanTags,
  GROUP_COLOR_INFO,
  groupColor,
  groupRuns,
  groupsInOrder,
  sortGroups,
  TEAM_GROUP_COLORS,
} from "./groups";
import { planInsertMany } from "./position";

describe("group colors", () => {
  it("keep 4.5:1 contrast between the label and its text", () => {
    for (const info of [...Object.values(GROUP_COLOR_INFO), ...Object.values(TEAM_GROUP_COLORS)]) {
      expect(contrastRatio(info.background, info.text), info.label).toBeGreaterThanOrEqual(4.5);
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
