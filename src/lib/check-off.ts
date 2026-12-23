// Checking one medal or raid boss off for many accounts at once, from its column header on the
// Medals and Rising Star Tracker pages: what a medal can be checked off at, who it changes, and the
// accounts the owner has unselected (remembered per page, on this device). Shared by client and
// server.

import {
  entryTier,
  isLegacyMedal,
  legacyLevelSchema,
  MEDAL_TIERS,
  type MedalEntry,
  type MedalTier,
} from "./medals";

const tierRank = (tier: MedalTier | null) => (tier ? MEDAL_TIERS.indexOf(tier) : -1);

/**
 * What checking a medal off saves: only a tier, or for Legacy 50 only the level on it (41 to 50).
 * Null when that isn't what the medal takes.
 */
export function checkOffEntry(
  medalKey: string,
  { tier, level }: { tier?: MedalTier | null; level?: number | null },
): MedalEntry | null {
  if (!isLegacyMedal(medalKey)) return tier && level == null ? { progress: null, tier } : null;
  const parsed = legacyLevelSchema.safeParse(level);
  return parsed.success && !tier ? { progress: parsed.data, tier: null } : null;
}

/**
 * Whether checking a medal off at `to` (a checkOffEntry) moves an account up from what it has.
 * Accounts already there or higher are left alone, count and all: this never lowers one.
 */
export function raisesMedal(targets: readonly number[], from: MedalEntry, to: MedalEntry): boolean {
  if (to.progress != null) return (from.progress ?? 0) < to.progress;
  return tierRank(entryTier(targets, from)) < tierRank(to.tier);
}

/** The pages that remember unselected accounts, each its own list. */
export type CheckOffPage = "medals" | "risingstar";

/** localStorage key for a page's unselected accounts. */
export const unselectedKey = (page: CheckOffPage) => `celadon.checkOffUnselected.${page}`;

/**
 * The unselected accounts as saved (a JSON list of account ids); anything else is none. The
 * unselected ones are kept, not the selected, so an account added later starts selected.
 */
export function parseUnselected(saved: string | null): Set<string> {
  try {
    const ids: unknown = JSON.parse(saved ?? "[]");
    return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

/** `unselected` after selecting (or unselecting) these accounts; the rest stay as they were. */
export function withSelected(
  unselected: ReadonlySet<string>,
  ids: readonly string[],
  selected: boolean,
): Set<string> {
  const next = new Set(unselected);
  for (const id of ids) {
    if (selected) next.delete(id);
    else next.add(id);
  }
  return next;
}
