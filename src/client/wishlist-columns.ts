// What the Wishlist's pieces share about columns: the column as the screen uses it, its name,
// and how a Wishlist page's filter (and the search) finds it. No JSX, so plain helpers.

import type {
  WishlistColumnFieldsFragment,
  WishlistPageFieldsFragment,
  WishlistTagFieldsFragment,
} from "@/gql/graphql";
import { FLAG_LABELS } from "@/lib/owned-pokemon";
import { matchesPokemon, textChip, type ChipTarget, type SearchChip } from "@/lib/search-chips";
import { DATA_FILTER_LABELS, DATA_FILTERS, type DataFilter } from "@/lib/trade";
import {
  inPageOrder,
  WISHLIST_FLAGS,
  type WishlistFilterChip,
  type WishlistFilterKind,
} from "@/lib/wishlist";
import { hasTag } from "./components/AccountSearch";
import { ownedName, toView, type OwnedPokemonView } from "./components/OwnedPokemon";

export type WishlistTag = WishlistTagFieldsFragment;
export type WishlistPage = WishlistPageFieldsFragment;

export type WishlistColumn = {
  id: string;
  count: number;
  pokemon: OwnedPokemonView;
  /** The owner's own name for it, if any. */
  label?: string | null;
  note?: string | null;
  /** Its column tags (ids of `wishlistTags`). */
  tagIds?: readonly string[];
};

/** A column from the API as the screen uses it. */
export const toColumn = (c: WishlistColumnFieldsFragment): WishlistColumn => ({
  id: c.id,
  count: c.count,
  pokemon: toView(c.pokemon),
  label: c.label,
  note: c.note,
  tagIds: c.tagIds,
});

/** The Pokémon's name with its tags ("Shiny Rayquaza"). */
export const pokemonName = (c: WishlistColumn) => ownedName(c.pokemon, WISHLIST_FLAGS);

/** What a column is called: the owner's own name, else the Pokémon's. */
export const columnName = (c: WishlistColumn) => c.label || pokemonName(c);

/** A column's tags, in the owner's tag order. */
export const tagsOfColumn = (c: WishlistColumn, tags: readonly WishlistTag[]) =>
  tags.filter((t) => c.tagIds?.includes(t.id));

// Column tags and single columns are "item" chips in the chip search, told apart by a prefix.
const TAG_PREFIX = "t:";
const COLUMN_PREFIX = "c:";

/** The search chip for a column tag (the Wishlist's search and a page's filter offer them). */
export const tagChip = (t: WishlistTag): SearchChip => ({
  kind: "item",
  id: TAG_PREFIX + t.id,
  label: t.name,
  kindLabel: "Column Tag",
});

export const columnChip = (c: WishlistColumn): SearchChip => ({
  kind: "item",
  id: COLUMN_PREFIX + c.id,
  label: columnName(c),
  detail: c.label ? pokemonName(c) : undefined,
  kindLabel: "Column",
});

/** The Pokémon tags and data flags (shiny, legendary…) as chips. */
export const FLAG_CHIPS: SearchChip[] = [
  ...WISHLIST_FLAGS.map((f) => ({ kind: "tag" as const, id: f, label: FLAG_LABELS[f] })),
  ...DATA_FILTERS.map((f) => ({ kind: "tag" as const, id: f, label: DATA_FILTER_LABELS[f] })),
];

/** Whether the column has a column tag chip's tag, or is a column chip's column. */
export function hasItem(c: WishlistColumn, itemId: string): boolean {
  if (itemId.startsWith(TAG_PREFIX)) return !!c.tagIds?.includes(itemId.slice(TAG_PREFIX.length));
  if (itemId.startsWith(COLUMN_PREFIX)) return c.id === itemId.slice(COLUMN_PREFIX.length);
  return false;
}

/** Text a search finds a column by, besides the Pokémon: its own name, note and tag names. */
export const columnText = (c: WishlistColumn, tags: readonly WishlistTag[]) => [
  c.label ?? "",
  c.note ?? "",
  ...tagsOfColumn(c, tags).map((t) => t.name),
];

/** A page's stored filter as chips for the chip search (parts naming deleted things drop out). */
export function filterToChips(
  filter: readonly WishlistFilterChip[],
  { columns, tags }: { columns: readonly WishlistColumn[]; tags: readonly WishlistTag[] },
): SearchChip[] {
  return filter.flatMap((f): SearchChip[] => {
    switch (f.kind) {
      case "TAG":
        return tags.filter((t) => t.id === f.value).map(tagChip);
      case "COLUMN":
        return columns.filter((c) => c.id === f.value).map(columnChip);
      case "FLAG":
        return FLAG_CHIPS.filter((c) => c.id === f.value);
      case "TEXT":
        return [textChip(f.value)];
    }
  });
}

/** Chips from the chip search as a page's filter to save. */
export function chipsToFilter(chips: readonly SearchChip[]): WishlistFilterChip[] {
  return chips.flatMap((c): WishlistFilterChip[] => {
    const part = (kind: WishlistFilterKind, value: string) => [{ kind, value }];
    if (c.kind === "text") return part("TEXT", c.label);
    if (c.kind === "tag") return part("FLAG", c.id);
    if (c.kind === "item" && c.id.startsWith(TAG_PREFIX))
      return part("TAG", c.id.slice(TAG_PREFIX.length));
    if (c.kind === "item" && c.id.startsWith(COLUMN_PREFIX))
      return part("COLUMN", c.id.slice(COLUMN_PREFIX.length));
    return [];
  });
}

/** What a page's filter (and the search's Pokémon side) looks at in one column. */
export function columnTarget(c: WishlistColumn, tags: readonly WishlistTag[]): ChipTarget {
  const p = c.pokemon;
  return {
    accountId: "",
    text: [
      ownedName(p),
      ...columnText(c, tags),
      ...DATA_FILTERS.filter((f: DataFilter) => p.pokemon?.[f]).map((f) => DATA_FILTER_LABELS[f]),
    ],
    dex: p.pokemon?.dex,
    hasTag: (tag) => hasItem(c, tag) || hasTag(p, tag),
  };
}

/** Whether a page's filter picks the column: any part matching it (no parts: every column). */
export function pageShows(
  page: { filter: readonly WishlistFilterChip[] },
  column: WishlistColumn,
  context: { columns: readonly WishlistColumn[]; tags: readonly WishlistTag[] },
): boolean {
  if (page.filter.length === 0) return true;
  const chips = filterToChips(page.filter, context);
  // Every part named something since deleted: the page shows nothing rather than everything.
  if (chips.length === 0) return false;
  return matchesPokemon(columnTarget(column, context.tags), chips);
}

/**
 * The columns a page shows, in its own order (or, with no page, every column in the main order).
 */
export function columnsOnPage(
  page: { filter: readonly WishlistFilterChip[]; order: readonly string[] } | null,
  columns: readonly WishlistColumn[],
  tags: readonly WishlistTag[],
): WishlistColumn[] {
  if (!page) return [...columns];
  return inPageOrder(
    columns.filter((c) => pageShows(page, c, { columns, tags })),
    page.order,
  );
}
