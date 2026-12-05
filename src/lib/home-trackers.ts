// Home's tracker sections: short summaries of the Lucky Chart, Battle Parties, Wishlist, Unown,
// Medals and Gyms tabs. Each takes the accounts Home is showing (see trackerAccounts) and that
// tab's data, and returns what needs doing, most useful first.

import { needsWork, PARTY_TYPES, type BattleRating, type PartyType } from "./battle";
import { nextTier, type MedalTier } from "./medals";
import { hasLetter, UNOWN_LETTERS, type UnownMarks } from "./unown";
import { slotsOf, stillNeeded, type WishState } from "./wishlist";

type TrackerAccount = { id: string; bulk: boolean };

/**
 * The accounts the tracker sections cover: every one shown when Home is filtered from the side
 * nav (the pick decides, bulk included), else the shown ones without bulk accounts.
 */
export const trackerAccounts = <A extends TrackerAccount>(shown: readonly A[], scoped: boolean) =>
  scoped ? [...shown] : shown.filter((a) => !a.bulk);

/**
 * Lucky Friends: with a main account, the others that aren't lucky friends with it; without one,
 * the accounts with no lucky friends at all.
 */
export function luckySummary<A extends TrackerAccount & { main: boolean }>(
  accounts: readonly A[],
  pairs: readonly { accountIds: readonly string[] }[],
  main: A | null,
): { main: A | null; missing: A[] } {
  const friends = new Map<string, Set<string>>();
  for (const { accountIds } of pairs) {
    const [a, b] = accountIds;
    if (!a || !b) continue;
    friends.set(a, (friends.get(a) ?? new Set()).add(b));
    friends.set(b, (friends.get(b) ?? new Set()).add(a));
  }
  const missing = main
    ? accounts.filter((a) => a.id !== main.id && !friends.get(main.id)?.has(a.id))
    : accounts.filter((a) => !friends.get(a.id)?.size);
  return { main, missing };
}

/** Battle Parties: per account, the party types not made yet or rated C or D, most first. */
export function battleSummary<
  A extends TrackerAccount & {
    battleParties: readonly { type: PartyType; rating?: BattleRating | null }[];
  },
>(accounts: readonly A[]): { account: A; types: PartyType[] }[] {
  return accounts
    .map((account) => {
      const rating = new Map(account.battleParties.map((p) => [p.type, p.rating ?? null]));
      // A type with no party at all needs work too.
      const types = PARTY_TYPES.filter((t) => needsWork(rating.get(t)));
      return { account, types };
    })
    .filter((s) => s.types.length > 0)
    .sort((a, b) => b.types.length - a.types.length);
}

/**
 * Wishlist: each column's Pokémon with the accounts that still want it (Needs or Replace) and how
 * many boxes, most accounts first, then in column order. `total` counts every such box.
 */
export function wishlistSummary<C extends { id: string; count: number }>(
  columns: readonly C[],
  accounts: readonly (TrackerAccount & {
    wishlist: readonly { columnId: string; slots: readonly WishState[] }[];
  })[],
): { total: number; columns: { column: C; accounts: number; boxes: number }[] } {
  let total = 0;
  const rows = columns.map((column, index) => {
    let wanting = 0;
    let boxes = 0;
    for (const account of accounts) {
      const saved = account.wishlist.find((m) => m.columnId === column.id)?.slots;
      const needed = stillNeeded(slotsOf(saved, column.count));
      if (needed > 0) wanting += 1;
      boxes += needed;
    }
    total += boxes;
    return { column, accounts: wanting, boxes, index };
  });
  return {
    total,
    columns: rows
      .filter((r) => r.boxes > 0)
      .sort((a, b) => b.accounts - a.accounts || a.index - b.index)
      .map(({ column, accounts: n, boxes }) => ({ column, accounts: n, boxes })),
  };
}

/**
 * Unown: per account, the letters it has no Unown of (any kind, like the tab's Any view), fewest
 * missing first; finished accounts are left out.
 */
export function unownSummary<A extends TrackerAccount & { unown: UnownMarks }>(
  accounts: readonly A[],
): { account: A; missing: string[] }[] {
  return accounts
    .map((account) => ({
      account,
      missing: UNOWN_LETTERS.filter((l) => !hasLetter(account.unown, "any", l)) as string[],
    }))
    .filter((s) => s.missing.length > 0)
    .sort((a, b) => a.missing.length - b.missing.length);
}

/**
 * Medals: every counted entry still short of platinum, closest to its next tier first (by how far
 * along from the last tier). Entries with only a tier picked, or a count of 0, have no distance.
 */
export function medalSummary<
  M extends { id: string; targets: readonly number[] },
  A extends TrackerAccount & {
    medalProgress: readonly { medalKey: string; progress?: number | null }[];
  },
>(
  medals: readonly M[],
  accounts: readonly A[],
): {
  account: A;
  medal: M;
  progress: number;
  tier: MedalTier;
  target: number;
  fraction: number;
}[] {
  const byKey = new Map(medals.map((m) => [m.id, m]));
  return accounts
    .flatMap((account) =>
      account.medalProgress.flatMap((entry) => {
        const medal = byKey.get(entry.medalKey);
        if (!medal || !entry.progress) return [];
        const next = nextTier(medal.targets, entry.progress);
        return next ? [{ account, medal, progress: entry.progress, ...next }] : [];
      }),
    )
    .sort((a, b) => b.fraction - a.fraction);
}

/** Gyms: how many Pokémon are in gyms, on how many accounts, and the gyms longest held first. */
export function gymSummary<G extends { accountId: string; addedAt: string | Date }>(
  gyms: readonly G[],
  accounts: readonly { id: string }[],
): { total: number; accounts: number; longest: G[] } {
  const ids = new Set(accounts.map((a) => a.id));
  const shown = gyms.filter((g) => ids.has(g.accountId));
  return {
    total: shown.length,
    accounts: new Set(shown.map((g) => g.accountId)).size,
    longest: [...shown].sort((a, b) => +new Date(a.addedAt) - +new Date(b.addedAt)),
  };
}
