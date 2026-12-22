import { describe, expect, it } from "vitest";
import {
  bossGroups,
  bossKey,
  bossKeySchema,
  bossName,
  compareRaided,
  parseBossKey,
  RAID_KINDS,
  tierLabel,
  type RaidKind,
} from "./raids";

describe("boss keys", () => {
  it("go back and forth for every kind", () => {
    for (const kind of RAID_KINDS) {
      for (const id of ["ONIX", "GOLEM_ALOLA", "pm1025", "pm76.fALOLA"]) {
        expect(parseBossKey(bossKey({ id, kind }))).toEqual({ id, kind });
      }
    }
    expect(bossKey({ id: "GOLEM_ALOLA", kind: "NORMAL" })).toBe("GOLEM_ALOLA");
    expect(bossKey({ id: "ONIX", kind: "SHADOW" })).toBe("ONIX|SHADOW");
  });

  it("refuse anything else, and a second way to write the same boss", () => {
    const bad = ["", "onix", "ONIX|NORMAL", "ONIX|SHINY", "ONIX|", "|SHADOW", "ONIX|SHADOW|MEGA"];
    for (const key of [...bad, "ONIX ", "$where", "a".repeat(200), "A".repeat(200)]) {
      expect(parseBossKey(key), key).toBeNull();
      expect(bossKeySchema.safeParse(key).success, key).toBe(false);
    }
  });
});

it("names each kind", () => {
  expect(bossName("NORMAL", "Golem (Alola)")).toBe("Golem (Alola)");
  expect(bossName("SHADOW", "Onix")).toBe("Shadow Onix");
  expect(bossName("MEGA", "Skarmory")).toBe("Mega Skarmory");
  expect(bossName("MEGA_X", "Charizard")).toBe("Mega Charizard X");
  expect(bossName("MEGA_Y", "Charizard")).toBe("Mega Charizard Y");
  expect(bossName("PRIMAL", "Groudon")).toBe("Primal Groudon");
});

it("orders raided bosses by dex, then form, then kind", () => {
  const boss = (dex: number, key: string) => ({ dex, key, kind: parseBossKey(key)!.kind });
  const list = [
    boss(131, "LAPRAS"),
    boss(95, "ONIX|SHADOW"),
    boss(76, "GOLEM_ALOLA"),
    boss(95, "ONIX"),
    boss(76, "GOLEM|SHADOW"),
    boss(76, "GOLEM"),
  ];
  expect(list.sort(compareRaided).map((b) => b.key)).toEqual([
    "GOLEM",
    "GOLEM|SHADOW",
    "GOLEM_ALOLA",
    "ONIX",
    "ONIX|SHADOW",
    "LAPRAS",
  ]);
});

it("groups current bosses by raid level, hardest first and Shadow last", () => {
  expect(tierLabel("3-Star Raids")).toBe("3-Star");
  expect(tierLabel("Mega Raids")).toBe("Mega");
  const boss = (tier: string, kind: RaidKind = "NORMAL") => ({ tier, boss: { kind } });
  const groups = bossGroups([
    boss("1-Star"),
    boss("1-Star", "SHADOW"),
    boss("3-Star"),
    boss("5-Star", "SHADOW"),
    boss("Mega", "MEGA"),
    boss("1-Star"),
    boss("5-Star"),
    boss("Elite"),
  ]);
  expect(groups.map((g) => [g.label, g.bosses.length])).toEqual([
    ["Elite", 1],
    ["5-Star", 1],
    ["Mega", 1],
    ["3-Star", 1],
    ["1-Star", 2],
    ["Shadow 5-Star", 1],
    ["Shadow 1-Star", 1],
  ]);
});
