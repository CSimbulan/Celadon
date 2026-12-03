// The Wishlist: what each account still needs. The owner picks the columns (a Pokémon, maybe with
// tags, and how many of it each account should have); each account has that many boxes per
// column, each one Needs, Has, Replace (has one, but it should be swapped) or Not Needed.

import { z } from "zod";
import type { OwnedPokemonFlag } from "./owned-pokemon";

export const WISH_STATES = ["NEED", "HAS", "REPLACE", "SKIP"] as const;
export type WishState = (typeof WISH_STATES)[number];

export const WISH_LABELS: Record<WishState, string> = {
  NEED: "Needs",
  HAS: "Has",
  REPLACE: "Replace",
  SKIP: "Not Needed",
};

/** What a click does: Needs → Has → Replace → Not Needed → Needs. */
export function nextState(state: WishState): WishState {
  return WISH_STATES[(WISH_STATES.indexOf(state) + 1) % WISH_STATES.length]!;
}

/** The most boxes one column can have. */
export const COLUMN_COUNT_MAX = 10;
/** The most columns one person can have. */
export const COLUMN_LIMIT = 60;

export const columnCountSchema = z
  .number({ error: "Enter a number" })
  .int("Use a whole number")
  .min(1, "At least 1")
  .max(COLUMN_COUNT_MAX, `At most ${COLUMN_COUNT_MAX}`);

export const wishStateSchema = z.enum(WISH_STATES);

/** Tags a column can have: any a wanted Pokémon can (mega is only for battle). */
export const WISHLIST_FLAGS = [
  "shiny",
  "lucky",
  "shadow",
  "purified",
  "dynamax",
  "gigantamax",
] as const satisfies readonly OwnedPokemonFlag[];

/** The columns a new Wishlist starts with (each species' base form, one box each). */
export const DEFAULT_WISHLIST_SPECIES = [
  "ZACIAN",
  "ZAMAZENTA",
  "NECROZMA",
  "KYUREM",
  "RAYQUAZA",
  "KYOGRE",
  "GROUDON",
] as const;

/** An account's boxes for one column, `count` long: saved states, Needs for the rest. */
export function slotsOf(saved: readonly WishState[] | undefined, count: number): WishState[] {
  return Array.from({ length: count }, (_, i) => saved?.[i] ?? "NEED");
}

/** How many boxes still want a Pokémon: Needs plus Replace. */
export const stillNeeded = (slots: readonly WishState[]) =>
  slots.filter((s) => s === "NEED" || s === "REPLACE").length;

/** Saved slots without the trailing Needs (the default), so an all-Needs row saves nothing. */
export function trimSlots(slots: readonly WishState[]): WishState[] {
  let end = slots.length;
  while (end > 0 && slots[end - 1] === "NEED") end--;
  return slots.slice(0, end);
}
