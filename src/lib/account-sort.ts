// How pages order accounts. General: the owner's own order, or by a column. The other pages:
// the same as General, their own order (battle and trade pages), or a few columns of their own.

import { TEAMS, type Team } from "./teams";

export const ACCOUNT_SORT_KEYS = [
  "custom",
  "name",
  "team",
  "group",
  "level",
  "raidPasses",
  "remoteRaidPasses",
  "maxParticles",
  "coins",
  "rareCandy",
  "rareCandyXl",
] as const;
export type AccountSortKey = (typeof ACCOUNT_SORT_KEYS)[number];
export type AccountSort = { key: AccountSortKey; dir: "asc" | "desc" };

export const DEFAULT_SORT: AccountSort = { key: "custom", dir: "asc" };

export const SORT_LABELS: Record<AccountSortKey, string> = {
  custom: "Your Order",
  name: "Name",
  team: "Team",
  group: "Group",
  level: "Level",
  raidPasses: "Raid Passes",
  remoteRaidPasses: "Remote Raid Passes",
  maxParticles: "Max Particles",
  coins: "Coins",
  rareCandy: "Rare Candy",
  rareCandyXl: "Rare Candy XL",
};

/** Columns that read best biggest-first the first time they're clicked. */
export const DESCENDING_FIRST: readonly AccountSortKey[] = [
  "level",
  "raidPasses",
  "remoteRaidPasses",
  "maxParticles",
  "coins",
  "rareCandy",
  "rareCandyXl",
];

type Sortable = {
  name: string;
  team: Team;
  level: number;
  raidPasses: number;
  remoteRaidPasses: number;
  maxParticles: number;
  coins: number;
  rareCandy: number;
  rareCandyXl: number;
};

type SortOptions<T> = {
  /** The group's name, for sorting by group; accounts in no group come last either way. */
  groupNameOf?: (account: T) => string | null;
  /** The owner's order that ties fall back to (and "custom" sorts by). Default: `position`. */
  positionOf?: (account: T) => string;
};

const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });
// Plain code-unit comparison, matching MongoDB's sort of position keys. Not localeCompare.
const byKey = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
const ownPosition = (a: unknown) => (a as { position?: string | null }).position ?? "";

/**
 * A sorted copy. Ties fall back to the owner's order, so equal values keep a stable order.
 */
export function sortAccounts<T extends Sortable>(
  accounts: readonly T[],
  sort: AccountSort,
  { groupNameOf = () => null, positionOf = ownPosition }: SortOptions<T> = {},
): T[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  const byPosition = (a: T, b: T) => byKey(positionOf(a), positionOf(b));
  if (sort.key === "group") {
    return [...accounts].sort((a, b) => {
      const [x, y] = [groupNameOf(a), groupNameOf(b)];
      if (x === null || y === null)
        return (x === null ? 1 : 0) - (y === null ? 1 : 0) || byPosition(a, b);
      return sign * byName.compare(x, y) || byPosition(a, b);
    });
  }
  const compare = (a: T, b: T): number => {
    switch (sort.key) {
      case "custom":
        return 0;
      case "name":
        return byName.compare(a.name, b.name);
      case "team":
        return TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team);
      case "group":
        return 0; // handled above
      default:
        return a[sort.key] - b[sort.key];
    }
  };
  return [...accounts].sort((a, b) => sign * compare(a, b) || byPosition(a, b));
}

/** Parse a saved sort (from localStorage), falling back to the default. */
export function parseSort(value: unknown): AccountSort {
  if (typeof value !== "string") return DEFAULT_SORT;
  const [key, dir] = value.split(":");
  if (
    !(ACCOUNT_SORT_KEYS as readonly string[]).includes(key) ||
    (dir !== "asc" && dir !== "desc")
  ) {
    return DEFAULT_SORT;
  }
  return { key: key as AccountSortKey, dir };
}

export const serializeSort = (sort: { key: string; dir: "asc" | "desc" }) =>
  `${sort.key}:${sort.dir}`;

// ---- Other pages ----

/**
 * How a page other than General orders its accounts: `general` follows General's sort (whatever
 * it is on this device), `own` is the page's own drag order (battle and trade pages only), and
 * `extra` is the page's own count (lucky friends, letters caught…).
 */
export const PAGE_SORT_KEYS = [
  "general",
  "own",
  "name",
  "team",
  "group",
  "level",
  "extra",
] as const;
export type PageSortKey = (typeof PAGE_SORT_KEYS)[number];
export type PageSort = { key: PageSortKey; dir: "asc" | "desc" };

/** Sorts with no direction of their own. */
export const FIXED_ORDER: readonly PageSortKey[] = ["general", "own"];
/** The direction a sort starts in when picked. */
export const startDir = (key: PageSortKey): "asc" | "desc" =>
  key === "level" || key === "extra" ? "desc" : "asc";

/** Parse a saved page sort, falling back to `fallback` (also when `own` isn't offered). */
export function parsePageSort(value: unknown, fallback: PageSort, hasOwn: boolean): PageSort {
  if (typeof value !== "string") return fallback;
  const [key, dir] = value.split(":");
  if (
    !(PAGE_SORT_KEYS as readonly string[]).includes(key) ||
    (dir !== "asc" && dir !== "desc") ||
    (key === "own" && !hasOwn)
  ) {
    return fallback;
  }
  return { key: key as PageSortKey, dir };
}

type PageSortable = Sortable & { generalPosition: string; position?: string | null };

/**
 * A sorted copy for a page. Ties fall back to the page's own order when it has one (`hasOwn`),
 * else to General's drag order.
 */
export function sortForPage<T extends PageSortable>(
  accounts: readonly T[],
  sort: PageSort,
  {
    general,
    hasOwn,
    groupNameOf,
    extraOf = () => 0,
  }: {
    general: AccountSort;
    hasOwn: boolean;
    groupNameOf?: (account: T) => string | null;
    extraOf?: (account: T) => number;
  },
): T[] {
  const generalPosition = (a: T) => a.generalPosition;
  const base = hasOwn ? ownPosition : generalPosition;
  switch (sort.key) {
    case "general":
      return sortAccounts(accounts, general, { groupNameOf, positionOf: generalPosition });
    case "own":
      return sortAccounts(accounts, DEFAULT_SORT, { positionOf: base });
    case "extra": {
      const sign = sort.dir === "asc" ? 1 : -1;
      return [...accounts].sort(
        (a, b) => sign * (extraOf(a) - extraOf(b)) || byKey(base(a), base(b)),
      );
    }
    default:
      return sortAccounts(
        accounts,
        { key: sort.key, dir: sort.dir },
        { groupNameOf, positionOf: base },
      );
  }
}
