import { describe, expect, it } from "vitest";
import {
  DEFAULT_SORT,
  parsePageSort,
  parseSort,
  serializeSort,
  sortAccounts,
  sortForPage,
} from "./account-sort";

const account = (name: string, position: string, extra: object = {}) => ({
  name,
  position,
  team: "NONE" as const,
  level: 1,
  raidPasses: 0,
  remoteRaidPasses: 0,
  maxParticles: 0,
  coins: 0,
  rareCandy: 0,
  rareCandyXl: 0,
  ...extra,
});

const accounts = [
  account("misty", "a2", { team: "MYSTIC", level: 40, raidPasses: 3, rareCandyXl: 7 }),
  account("Ash", "a0", { team: "VALOR", level: 50, raidPasses: 3 }),
  account("Brock 10", "a1", { team: "INSTINCT", level: 12, coins: 250, rareCandy: 40 }),
  account("Brock 9", "a3", { level: 12, coins: 1200, rareCandy: 300, rareCandyXl: 2 }),
];
const names = (list: { name: string }[]) => list.map((a) => a.name);

describe("sortAccounts", () => {
  it("keeps the owner's order", () => {
    expect(names(sortAccounts(accounts, { key: "custom", dir: "asc" }))).toEqual([
      "Ash",
      "Brock 10",
      "misty",
      "Brock 9",
    ]);
  });

  it("sorts names ignoring case, with numbers in number order", () => {
    expect(names(sortAccounts(accounts, { key: "name", dir: "asc" }))).toEqual([
      "Ash",
      "Brock 9",
      "Brock 10",
      "misty",
    ]);
  });

  it("sorts teams Mystic, Valor, Instinct, then none", () => {
    expect(names(sortAccounts(accounts, { key: "team", dir: "asc" }))).toEqual([
      "misty",
      "Ash",
      "Brock 10",
      "Brock 9",
    ]);
  });

  it("sorts numbers either way, ties in the owner's order", () => {
    expect(names(sortAccounts(accounts, { key: "level", dir: "desc" }))).toEqual([
      "Ash",
      "misty",
      "Brock 10",
      "Brock 9",
    ]);
    expect(names(sortAccounts(accounts, { key: "raidPasses", dir: "desc" }))).toEqual([
      "Ash",
      "misty",
      "Brock 10",
      "Brock 9",
    ]);
    expect(names(sortAccounts(accounts, { key: "coins", dir: "desc" }))).toEqual([
      "Brock 9",
      "Brock 10",
      "Ash",
      "misty",
    ]);
    expect(names(sortAccounts(accounts, { key: "rareCandy", dir: "desc" }))).toEqual([
      "Brock 9",
      "Brock 10",
      "Ash",
      "misty",
    ]);
    expect(names(sortAccounts(accounts, { key: "rareCandyXl", dir: "asc" }))).toEqual([
      "Ash",
      "Brock 10",
      "Brock 9",
      "misty",
    ]);
  });
});

describe("saved sorts", () => {
  it("round-trip, and fall back to the owner's order when unreadable", () => {
    expect(parseSort(serializeSort({ key: "level", dir: "desc" }))).toEqual({
      key: "level",
      dir: "desc",
    });
    for (const bad of [null, "", "level", "password:asc", "level:up", 3]) {
      expect(parseSort(bad)).toEqual({ key: "custom", dir: "asc" });
    }
  });
});

describe("sortForPage", () => {
  // Own (battle) order: Brock 9, misty, Ash, Brock 10. General's order: Ash, Brock 10, misty, Brock 9.
  const onPage = accounts.map((a, i) => ({
    ...a,
    generalPosition: a.position,
    position: ["b1", "b2", "b3", "b0"][i],
    lucky: [2, 0, 2, 1][i],
  }));
  const general = DEFAULT_SORT;

  it("follows General's sort, whatever it is", () => {
    const sort = { key: "general", dir: "asc" } as const;
    expect(names(sortForPage(onPage, sort, { general, hasOwn: true }))).toEqual([
      "Ash",
      "Brock 10",
      "misty",
      "Brock 9",
    ]);
    const byLevel = { key: "level", dir: "desc" } as const;
    expect(names(sortForPage(onPage, sort, { general: byLevel, hasOwn: true }))).toEqual([
      "Ash",
      "misty",
      "Brock 10",
      "Brock 9",
    ]);
  });

  it("uses the page's own order, and breaks ties with it", () => {
    expect(
      names(sortForPage(onPage, { key: "own", dir: "asc" }, { general, hasOwn: true })),
    ).toEqual(["Brock 9", "misty", "Ash", "Brock 10"]);
    // Level ties (Brock 10 and Brock 9 are both 12) keep the own order.
    expect(
      names(sortForPage(onPage, { key: "level", dir: "desc" }, { general, hasOwn: true })),
    ).toEqual(["Ash", "misty", "Brock 9", "Brock 10"]);
    // Without an own order, ties keep General's order.
    expect(
      names(sortForPage(onPage, { key: "level", dir: "desc" }, { general, hasOwn: false })),
    ).toEqual(["Ash", "misty", "Brock 10", "Brock 9"]);
  });

  it("sorts by the page's own count", () => {
    const extraOf = (a: (typeof onPage)[number]) => a.lucky;
    expect(
      names(
        sortForPage(onPage, { key: "extra", dir: "desc" }, { general, hasOwn: false, extraOf }),
      ),
    ).toEqual(["Brock 10", "misty", "Brock 9", "Ash"]);
  });

  it("reads saved page sorts", () => {
    const fallback = { key: "general", dir: "asc" } as const;
    expect(parsePageSort("extra:desc", fallback, false)).toEqual({ key: "extra", dir: "desc" });
    expect(parsePageSort("own:asc", fallback, false)).toEqual(fallback);
    expect(parsePageSort("own:asc", fallback, true)).toEqual({ key: "own", dir: "asc" });
    expect(parsePageSort("raidPasses:asc", fallback, true)).toEqual(fallback);
    expect(parsePageSort(null, fallback, true)).toEqual(fallback);
  });
});
