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
