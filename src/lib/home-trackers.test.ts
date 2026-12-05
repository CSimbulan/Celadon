import { describe, expect, it } from "vitest";
import { PARTY_TYPES } from "./battle";
import {
  battleSummary,
  gymSummary,
  luckySummary,
  medalSummary,
  trackerAccounts,
  unownSummary,
  wishlistSummary,
} from "./home-trackers";
import { UNOWN_LETTERS } from "./unown";

const account = <E extends object = object>(id: string, extra?: E) => ({
  id,
  bulk: false,
  main: false,
  ...(extra as E),
});

describe("trackerAccounts", () => {
  it("leaves out bulk accounts unless Home is filtered", () => {
    const list = [account("a"), account("b", { bulk: true })];
    expect(trackerAccounts(list, false).map((a) => a.id)).toEqual(["a"]);
    expect(trackerAccounts(list, true).map((a) => a.id)).toEqual(["a", "b"]);
  });
});

describe("luckySummary", () => {
  const ash = account("ash", { main: true });
  const misty = account("misty");
  const brock = account("brock");
  const pairs = [{ accountIds: ["ash", "misty"] }];

  it("lists the accounts that aren't lucky friends with the main one", () => {
    expect(luckySummary([ash, misty, brock], pairs, ash).missing).toEqual([brock]);
  });

  it("without a main account, lists accounts with no lucky friends", () => {
    expect(luckySummary([ash, misty, brock], pairs, null).missing).toEqual([brock]);
  });
});

describe("battleSummary", () => {
  it("counts missing, unranked and C/D parties, most first", () => {
    const strong = account("strong", {
      battleParties: PARTY_TYPES.map((type) => ({ type, rating: "A" as const })),
    });
    const some = account("some", {
      battleParties: PARTY_TYPES.map((type, i) => ({
        type,
        rating: i === 0 ? ("D" as const) : i === 1 ? null : ("S" as const),
      })),
    });
    const none = account("none", { battleParties: [] });
    const rows = battleSummary([strong, some, none]);
    expect(rows.map((r) => r.account.id)).toEqual(["none", "some"]);
    expect(rows[0]!.types).toHaveLength(PARTY_TYPES.length);
    expect(rows[1]!.types).toEqual([PARTY_TYPES[0], PARTY_TYPES[1]]);
  });
});

describe("wishlistSummary", () => {
  it("counts boxes still needed per Pokémon, most accounts first", () => {
    const columns = [
      { id: "zacian", count: 1 },
      { id: "kyogre", count: 2 },
      { id: "done", count: 1 },
    ];
    const accounts = [
      account("a", {
        wishlist: [
          { columnId: "zacian", slots: ["HAS"] },
          { columnId: "done", slots: ["HAS"] },
        ],
      }),
      account("b", {
        wishlist: [
          { columnId: "kyogre", slots: ["REPLACE", "SKIP"] },
          { columnId: "done", slots: ["SKIP"] },
        ],
      }),
    ];
    const summary = wishlistSummary(columns, accounts as never);
    // Missing marks are Needs: a has 2 Kyogre boxes left, b one Zacian and one Kyogre (Replace).
    expect(summary.total).toBe(4);
    expect(summary.columns.map((c) => [c.column.id, c.accounts, c.boxes])).toEqual([
      ["kyogre", 2, 3],
      ["zacian", 1, 1],
    ]);
  });
});

describe("unownSummary", () => {
  const marks = (normal: readonly string[], shiny: readonly string[] = []) => ({
    normal,
    shiny,
    lucky: [],
    xxl: [],
    xxs: [],
  });

  it("lists missing letters of any kind, fewest missing first, finished ones left out", () => {
    const all = UNOWN_LETTERS.filter((l) => l !== "A" && l !== "?");
    const close = account("close", { unown: marks(all.slice(1), [all[0]!]) });
    const far = account("far", { unown: marks(["A"]) });
    const done = account("done", { unown: marks(UNOWN_LETTERS) });
    const rows = unownSummary([far, close, done]);
    expect(rows.map((r) => r.account.id)).toEqual(["close", "far"]);
    expect(rows[0]!.missing).toEqual(["A", "?"]);
    expect(rows[1]!.missing).toHaveLength(UNOWN_LETTERS.length - 1);
  });
});

describe("medalSummary", () => {
  it("lists counted medals short of platinum, closest to the next tier first", () => {
    const medals = [
      { id: "jogger", targets: [10, 100, 1000, 10000] },
      { id: "collector", targets: [30, 500, 2000, 50000] },
    ];
    const accounts = [
      account("a", {
        medalProgress: [
          { medalKey: "jogger", progress: 900 }, // 800 of 900 from Silver to Gold
          { medalKey: "collector", progress: 60000 }, // Platinum: left out
        ],
      }),
      account("b", {
        medalProgress: [
          { medalKey: "jogger", progress: 5 }, // half way to Bronze
          { medalKey: "collector", progress: null }, // a tier with no count: left out
          { medalKey: "gone", progress: 3 }, // a deleted medal: left out
        ],
      }),
    ];
    const rows = medalSummary(medals, accounts);
    expect(rows.map((r) => [r.account.id, r.medal.id, r.tier, r.target])).toEqual([
      ["a", "jogger", "GOLD", 1000],
      ["b", "jogger", "BRONZE", 10],
    ]);
    expect(rows[0]!.fraction).toBeCloseTo(800 / 900);
  });
});

describe("gymSummary", () => {
  it("counts the shown accounts' gyms, longest held first", () => {
    const gyms = [
      { id: "1", accountId: "a", addedAt: "2026-12-04T00:00:00Z" },
      { id: "2", accountId: "a", addedAt: "2026-12-01T00:00:00Z" },
      { id: "3", accountId: "b", addedAt: "2026-12-03T00:00:00Z" },
      { id: "4", accountId: "hidden", addedAt: "2026-11-01T00:00:00Z" },
    ];
    const summary = gymSummary(gyms, [{ id: "a" }, { id: "b" }]);
    expect(summary.total).toBe(3);
    expect(summary.accounts).toBe(2);
    expect(summary.longest.map((g) => g.id)).toEqual(["2", "3", "1"]);
  });
});
