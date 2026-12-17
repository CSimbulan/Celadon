// The Wishlist: what each account still needs. The owner picks the columns (a Pokémon, maybe with
// tags, and how many of it each account should have); each account has that many boxes per
// column, each one Needs, Has, Replace (has one, but it should be swapped) or Not Needed.

import { z } from "zod";
import { cleanName } from "./names";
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
  "female",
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

// Column properties beyond the Pokémon: an optional name of the owner's own and a short note.

export const COLUMN_LABEL_MAX = 40;
export const COLUMN_NOTE_MAX = 200;

/** A column's own name ("" for none: the Pokémon's name shows). */
export const columnLabelSchema = z
  .string()
  .overwrite(cleanName)
  .max(COLUMN_LABEL_MAX, `Use at most ${COLUMN_LABEL_MAX} characters`);

/** A column's note, shown on hover ("" for none). */
export const columnNoteSchema = z
  .string()
  .trim()
  .max(COLUMN_NOTE_MAX, `Use at most ${COLUMN_NOTE_MAX} characters`);

/** The most column tags (the owner's own, such as Legendary) one person can have. */
export const WISHLIST_TAG_LIMIT = 50;

// Wishlist pages: the owner's saved filters of columns, each with its own name and column order.

export const WISHLIST_PAGE_LIMIT = 30;
export const WISHLIST_PAGE_NAME_MAX = 30;

export const wishlistPageNameSchema = z
  .string()
  .overwrite(cleanName)
  .min(1, "Name the page")
  .max(WISHLIST_PAGE_NAME_MAX, `Use at most ${WISHLIST_PAGE_NAME_MAX} characters`);

/**
 * What a page's filter can hold: a column tag (by id), a Pokémon tag or data flag (shiny,
 * legendary…), one column (by id), or text (which can use , & and brackets, like the search).
 * A column shows when any of them matches it; a page with none shows every column.
 */
export const WISHLIST_FILTER_KINDS = ["TAG", "FLAG", "COLUMN", "TEXT"] as const;
export type WishlistFilterKind = (typeof WISHLIST_FILTER_KINDS)[number];
export type WishlistFilterChip = { kind: WishlistFilterKind; value: string };

export const FILTER_CHIP_LIMIT = 40;
export const FILTER_TEXT_MAX = 100;

export const filterChipSchema = z.object({
  kind: z.enum(WISHLIST_FILTER_KINDS),
  value: z
    .string()
    .trim()
    .min(1, "A filter part can't be empty")
    .max(FILTER_TEXT_MAX, `Use at most ${FILTER_TEXT_MAX} characters`),
});

export const filterChipsSchema = z
  .array(filterChipSchema)
  .max(FILTER_CHIP_LIMIT, `A page can have at most ${FILTER_CHIP_LIMIT} filter parts`);

// Column order. Your Order is the drag order: the columns' `position` on the main Wishlist, a
// page's own `order` on a page (columns it hasn't placed yet go after, in the main order).

export const COLUMN_SORT_KEYS = ["own", "dex", "name", "needed", "count"] as const;
export type ColumnSortKey = (typeof COLUMN_SORT_KEYS)[number];

export const COLUMN_SORT_LABELS: Record<ColumnSortKey, string> = {
  own: "Your Order",
  dex: "Pokédex Number",
  name: "Name",
  needed: "Pokémon Needed",
  count: "Box Count",
};

/** A sort as saved on the device: "own", or a key and a direction ("needed:desc"). */
export const COLUMN_SORTS = [
  "own",
  ...COLUMN_SORT_KEYS.filter((k) => k !== "own").flatMap((k) => [`${k}:asc`, `${k}:desc`]),
] as readonly string[] as readonly ColumnSort[];
export type ColumnSort = "own" | `${Exclude<ColumnSortKey, "own">}:${"asc" | "desc"}`;

/** Which way a sort starts when picked: counts most first, the rest A to Z / lowest first. */
export const startColumnSort = (key: ColumnSortKey): ColumnSort =>
  key === "own" ? "own" : `${key}:${key === "needed" || key === "count" ? "desc" : "asc"}`;

export const columnSortKey = (sort: ColumnSort): ColumnSortKey =>
  sort === "own" ? "own" : (sort.split(":")[0] as ColumnSortKey);

/**
 * `columns` (already in Your Order) in the order `sort` picks. Ties keep Your Order, so the order
 * never jumps about.
 */
export function sortColumns<T>(
  columns: readonly T[],
  sort: ColumnSort,
  of: {
    dex: (c: T) => number | null;
    name: (c: T) => string;
    needed: (c: T) => number;
    count: (c: T) => number;
  },
): T[] {
  if (sort === "own") return [...columns];
  const [key, dir] = sort.split(":") as [Exclude<ColumnSortKey, "own">, "asc" | "desc"];
  const sign = dir === "asc" ? 1 : -1;
  const compare: (a: T, b: T) => number =
    key === "name"
      ? (a, b) => of.name(a).localeCompare(of.name(b))
      : (a, b) => {
          const value = key === "dex" ? (c: T) => of.dex(c) ?? Infinity : of[key];
          const x = value(a);
          const y = value(b);
          return x === y ? 0 : x < y ? -1 : 1;
        };
  return columns
    .map((c, i) => ({ c, i }))
    .sort((a, b) => sign * compare(a.c, b.c) || a.i - b.i)
    .map(({ c }) => c);
}

/** Columns (in the main order) in a page's order: those it has placed first, the rest after. */
export function inPageOrder<T extends { id: string }>(
  columns: readonly T[],
  order: readonly string[],
): T[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return columns
    .map((c, i) => ({ c, i, at: at.get(c.id) ?? order.length + i }))
    .sort((a, b) => a.at - b.at)
    .map(({ c }) => c);
}

/**
 * A page's order after a drag: the columns shown, in their new order, then the ones the page had
 * placed that weren't shown (kept for if its filter changes), minus any no longer there.
 */
export function mergePageOrder(
  shown: readonly string[],
  old: readonly string[],
  existing: ReadonlySet<string>,
): string[] {
  const listed = new Set(shown);
  return [...shown, ...old.filter((id) => !listed.has(id))].filter((id) => existing.has(id));
}
