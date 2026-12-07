// The Outbox: the Pokémon each account will send to the main account. The model, the GraphQL API
// and the TRADE note tab keep the page's old name, Trade Fodder, so saved data needs no change.
// One entry per account and Pokémon-with-tags (ownedKey): adding the same one again adds to its
// quantity.

import { z } from "zod";
import { TRADE_FLAGS, type OwnedPokemonFlag } from "./owned-pokemon";

export const QUANTITY_MAX = 9999;
export const TRADE_NOTE_MAX = 500;
/** The most Outbox entries (Outbox and Bulk together) one person can have. */
export const OUTBOX_ENTRY_LIMIT = 5000;

export const quantitySchema = z
  .number({ error: "Enter a number" })
  .int("Use a whole number")
  .min(1, "At least 1")
  .max(QUANTITY_MAX, `At most ${QUANTITY_MAX.toLocaleString("en")}`);

export const tradeNoteSchema = z
  .string()
  .trim()
  .max(TRADE_NOTE_MAX, `Use at most ${TRADE_NOTE_MAX} characters`);

/**
 * The note an entry keeps when the same Pokémon is added to it again (or two entries combine):
 * whichever one has a note, or both on separate lines when they differ, cut to the maximum.
 */
export function joinTradeNotes(kept: string, added: string): string {
  const [a, b] = [kept.trim(), added.trim()];
  if (!a) return b;
  if (!b || a === b) return a;
  return `${a}\n${b}`.slice(0, TRADE_NOTE_MAX).trimEnd();
}

/**
 * Compares entries by their place in their account's own Outbox order (`position`, set by
 * dragging); ones without a place come after. Sort an oldest-first list with it, since ties keep
 * their order.
 */
export function compareOutboxPosition(
  a: { position?: number | null },
  b: { position?: number | null },
) {
  const at = (e: { position?: number | null }) => e.position ?? Number.MAX_SAFE_INTEGER;
  return at(a) - at(b);
}

/**
 * The Outbox's Sort Pokémon By choices (the order inside each account), remembered per device.
 * "own" is the order set by dragging, and the default.
 */
export const OUTBOX_POKEMON_SORTS = ["own", "dex", "name", "quantity", "added"] as const;
export type OutboxPokemonSort = (typeof OUTBOX_POKEMON_SORTS)[number];

export const OUTBOX_POKEMON_SORT_LABELS: Record<OutboxPokemonSort, string> = {
  own: "Your Order",
  dex: "Pokédex Number",
  name: "Name",
  quantity: "Quantity",
  added: "Date Added",
};

type SortableEntry = {
  id: string;
  quantity: number;
  /** ISO time, so it compares as text. */
  createdAt: string;
  position?: number | null;
};

/**
 * How `sort` orders one account's Outbox Pokémon: Your Order (dragged; never-dragged ones after,
 * oldest first), Pokédex number, name (A to Z), quantity (most first) or date added (oldest
 * first). Ties fall back to Pokédex number, name and id, so the order never jumps about.
 */
export function outboxComparator<T extends SortableEntry>(
  sort: OutboxPokemonSort,
  { dexOf, nameOf }: { dexOf: (e: T) => number | null; nameOf: (e: T) => string },
): (a: T, b: T) => number {
  const dex = (e: T) => dexOf(e) ?? Number.MAX_SAFE_INTEGER;
  const byDex = (a: T, b: T) => dex(a) - dex(b);
  const byName = (a: T, b: T) => nameOf(a).localeCompare(nameOf(b));
  const byAdded = (a: T, b: T) => a.createdAt.localeCompare(b.createdAt);
  const firstBy: Record<OutboxPokemonSort, ((a: T, b: T) => number)[]> = {
    own: [compareOutboxPosition, byAdded],
    dex: [byDex, byName],
    name: [byName, byDex],
    quantity: [(a, b) => b.quantity - a.quantity, byDex, byName],
    added: [byAdded],
  };
  const steps = [...firstBy[sort], byDex, byName, (a: T, b: T) => a.id.localeCompare(b.id)];
  return (a, b) => {
    for (const step of steps) {
      const d = step(a, b);
      if (d) return d;
    }
    return 0;
  };
}

/** Flags the data gives a Pokémon, filterable beside the tags. */
export const DATA_FILTERS = ["legendary", "mythical", "ultraBeast", "costume"] as const;
export type DataFilter = (typeof DATA_FILTERS)[number];

export const DATA_FILTER_LABELS: Record<DataFilter, string> = {
  legendary: "Legendary",
  mythical: "Mythical",
  ultraBeast: "Ultra Beast",
  costume: "Costume",
};

/** What the tag filter can be set to: a tag, a flag from the data, or nothing. */
export type TradeFilter = (typeof TRADE_FLAGS)[number] | DataFilter | null;

/** Whether a tag is one Trade Fodder offers (shadow and mega aren't). */
export const isTradeFlag = (f: OwnedPokemonFlag) => (TRADE_FLAGS as readonly string[]).includes(f);
