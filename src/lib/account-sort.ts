// How the General tab orders accounts: the owner's own order, or by a column.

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
};

/** Columns that read best biggest-first the first time they're clicked. */
export const DESCENDING_FIRST: readonly AccountSortKey[] = [
  "level",
  "raidPasses",
  "remoteRaidPasses",
  "maxParticles",
];

type Sortable = {
  name: string;
  team: Team;
  level: number;
  raidPasses: number;
  remoteRaidPasses: number;
  maxParticles: number;
  position: string;
};

const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });
// Plain code-unit comparison, matching MongoDB's sort of position keys. Not localeCompare.
const byPosition = (a: Sortable, b: Sortable) =>
  a.position < b.position ? -1 : a.position > b.position ? 1 : 0;

/**
 * A sorted copy. Ties fall back to the owner's order, so equal values keep a stable order.
 * Sorting by group uses `groupNameOf`; accounts in no group come last either way.
 */
export function sortAccounts<T extends Sortable>(
  accounts: readonly T[],
  sort: AccountSort,
  groupNameOf: (account: T) => string | null = () => null,
): T[] {
  const sign = sort.dir === "asc" ? 1 : -1;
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

export const serializeSort = (sort: AccountSort) => `${sort.key}:${sort.dir}`;
