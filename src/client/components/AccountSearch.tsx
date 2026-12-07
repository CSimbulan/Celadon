"use client";

import { useState, type ReactNode } from "react";
import { formatFriendCode } from "@/lib/accounts";
import { FLAG_LABELS, type OwnedPokemonFlag } from "@/lib/owned-pokemon";
import {
  matchesAccount,
  matchesChips,
  matchesPokemon,
  searchesPokemon,
  type ChipTarget,
  type SearchChip,
} from "@/lib/search-chips";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { DATA_FILTER_LABELS, DATA_FILTERS, type DataFilter } from "@/lib/trade";
import { ChipSearch } from "./ChipSearch";
import type { GroupInfo } from "./Groups";
import { ownedName, type OwnedPokemonView } from "./OwnedPokemon";
import { TeamEmblem } from "./TeamChip";

type SearchAccount = {
  id: string;
  name: string;
  team: Team;
  groupId: string | null;
  /** Searched as text where the page loads them. */
  friendCode?: string;
  referralCode?: string;
};

/** The teams the search offers (not No Team). */
const TEAM_CHIPS: SearchChip[] = TEAMS.filter((t) => t !== "NONE").map((t) => ({
  kind: "team",
  id: t,
  label: TEAM_INFO[t].label,
}));

/** The tags a page offers (its own, in its order), then the flags from the data. */
function tagChips(flags: readonly OwnedPokemonFlag[]): SearchChip[] {
  return [
    ...flags.map((f) => ({ kind: "tag" as const, id: f, label: FLAG_LABELS[f] })),
    ...DATA_FILTERS.map((f) => ({ kind: "tag" as const, id: f, label: DATA_FILTER_LABELS[f] })),
  ];
}

const NO_ITEMS: SearchChip[] = [];

const isDataFilter = (tag: string): tag is DataFilter =>
  (DATA_FILTERS as readonly string[]).includes(tag);

/** Whether a Pokémon has a tag (shiny…) or a flag from the data (legendary…). */
export function hasTag(p: OwnedPokemonView, tag: string): boolean {
  return isDataFilter(tag) ? !!p.pokemon?.[tag] : !!p[tag as OwnedPokemonFlag];
}

type BaseOptions<A> = {
  /** The accounts the page shows (after its bulk switch), to suggest and to read names from. */
  accounts: readonly A[];
  groups: readonly { id: string; name: string }[];
  groupInfo: Map<string, GroupInfo>;
  placeholder: string;
};

/**
 * What both searches share: the box (accounts, groups, teams, then the page's own chips), what's
 * picked, the text an account can be found by, and the accounts picked by name, group or team.
 */
function useSearchBase<A extends SearchAccount>({
  accounts,
  groups,
  groupInfo,
  placeholder,
  extraOptions,
  example,
  extraIcon,
}: BaseOptions<A> & {
  extraOptions: SearchChip[];
  example?: string;
  extraIcon?: (chip: SearchChip) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<SearchChip[]>([]);

  const groupName = (a: A) => (a.groupId && groupInfo.get(a.groupId)?.group.name) || "";
  const groupTags = (a: A) => (a.groupId && groupInfo.get(a.groupId)?.group.tags) || [];
  const accountChips: SearchChip[] = accounts.map((a) => ({
    kind: "account",
    id: a.id,
    label: a.name,
    detail: groupName(a) || undefined,
  }));
  const groupChips: SearchChip[] = groups.map((g) => ({ kind: "group", id: g.id, label: g.name }));
  // Account, group and item chips follow what they name (a new name shows; a deleted or hidden
  // one drops out).
  const chips = picked.flatMap((c) =>
    c.kind === "account"
      ? accountChips.filter((a) => a.id === c.id)
      : c.kind === "group"
        ? groupChips.filter((g) => g.id === c.id)
        : c.kind === "item"
          ? extraOptions.filter((o) => o.kind === "item" && o.id === c.id)
          : [c],
  );

  const accountTarget = (a: A) => ({ accountId: a.id, groupId: a.groupId, team: a.team });
  /** The text that finds the account itself: name, group (and its tags), team and codes. */
  const accountText = (a: A) => [
    a.name,
    groupName(a),
    ...groupTags(a),
    a.team !== "NONE" ? TEAM_INFO[a.team].label : "",
    ...(a.friendCode ? [a.friendCode, formatFriendCode(a.friendCode)] : []),
    a.referralCode ?? "",
  ];

  // Picked accounts, and the accounts of picked groups and teams: they show even with nothing
  // that matches, so picking one always shows it.
  const pickedBy = (a: A) =>
    chips.some(
      (c) =>
        (c.kind === "account" && c.id === a.id) ||
        (c.kind === "group" && c.id === a.groupId) ||
        (c.kind === "team" && c.id === a.team),
    );
  const pickedAccounts = new Set(accounts.filter(pickedBy).map((a) => a.id));

  const box = (
    <ChipSearch
      label="Search"
      placeholder={placeholder}
      options={[...accountChips, ...groupChips, ...TEAM_CHIPS, ...extraOptions]}
      chips={chips}
      onChipsChange={setPicked}
      query={query}
      onQueryChange={setQuery}
      example={example}
      iconOf={(chip) => {
        const team =
          chip.kind === "team"
            ? (chip.id as Team)
            : chip.kind === "account" && accounts.find((a) => a.id === chip.id)?.team;
        // Decorative: the chip or suggestion already names the account or team.
        return team ? (
          <span aria-hidden className="flex shrink-0">
            <TeamEmblem team={team} size={14} />
          </span>
        ) : (
          (extraIcon?.(chip) ?? null)
        );
      }}
    />
  );

  return {
    box,
    chips,
    query,
    accountTarget,
    accountText,
    pickedAccounts,
    /** Whether anything is picked or typed (dragging to reorder is off meanwhile). */
    filtering: chips.length > 0 || query.trim() !== "",
  };
}

/**
 * The chip search for a page of accounts and their Pokémon: the box (accounts, groups, teams and
 * the page's tags), what's picked, and matchers. Pages lay out the results themselves: the Outbox
 * uses `matchesAny` (every chip widens); pages of accounts against Pokémon use `matchesAccount`
 * for the accounts and `matchesPokemon` for the Pokémon (see src/lib/search-chips.ts).
 */
export function useAccountSearch<A extends SearchAccount>({
  flags,
  items = NO_ITEMS,
  ...options
}: BaseOptions<A> & {
  /** The Pokémon tags the page uses. */
  flags: readonly OwnedPokemonFlag[];
  /** The page's own chips after the tags (the Wishlist's column tags), matched by `hasItem`. */
  items?: readonly SearchChip[];
}) {
  const base = useSearchBase({ ...options, extraOptions: [...tagChips(flags), ...items] });
  const { chips, query } = base;

  /** What the text of a chip can find for one of an account's Pokémon. */
  const target = (
    a: A,
    p: OwnedPokemonView,
    extraText: string[] = [],
    hasItem?: (id: string) => boolean,
  ): ChipTarget => ({
    ...base.accountTarget(a),
    text: [
      ownedName(p),
      ...base.accountText(a),
      ...DATA_FILTERS.filter((f) => p.pokemon?.[f]).map((f) => DATA_FILTER_LABELS[f]),
      ...extraText,
    ],
    dex: p.pokemon?.dex,
    hasTag: (tag) => !!hasItem?.(tag) || hasTag(p, tag),
  });

  return {
    box: base.box,
    filtering: base.filtering,
    /** Whether a tag or text chip, or typed text, is picking Pokémon. */
    searchesPokemon: searchesPokemon(chips, query),
    pickedAccounts: base.pickedAccounts,
    /** Every chip widens: the account or the Pokémon can match (the Outbox). */
    matchesAny: (a: A, p: OwnedPokemonView, extraText?: string[]) =>
      matchesChips(target(a, p, extraText), chips, query),
    /** The account passes the account, group and team chips. */
    matchesAccount: (a: A) => matchesAccount(base.accountTarget(a), chips),
    /**
     * The Pokémon passes the tag, item and text chips (text can also find the account's names).
     * `hasItem` says whether it has one of the page's own `items`.
     */
    matchesPokemon: (
      a: A,
      p: OwnedPokemonView,
      extraText?: string[],
      hasItem?: (id: string) => boolean,
    ) => matchesPokemon(target(a, p, extraText, hasItem), chips, query),
  };
}

/** One of a page's own things to search by (a medal), and the text that finds it. */
export type SearchItem = { id: string; label: string; text: string[] };

/**
 * The chip search for pages of accounts without Pokémon (General, Lucky Chart, Unown, Medals):
 * accounts, groups, teams and text (name, group, team, friend or referral code). `matches` ORs
 * every chip, like the Outbox. A page with its own things (the Medals page's medals) passes them
 * as `items`: they become chips too, and `matchesAccount` + `matchesItem` keep accounts and items
 * apart, like the Wishlist's rows and columns.
 */
export function useAccountsOnlySearch<A extends SearchAccount>({
  items = [],
  itemLabel = "Item",
  itemIcon,
  ...options
}: BaseOptions<A> & {
  items?: readonly SearchItem[];
  /** What the suggestions call an item ("Medal"). */
  itemLabel?: string;
  itemIcon?: ReactNode;
}) {
  const base = useSearchBase({
    ...options,
    extraOptions: items.map((i) => ({
      kind: "item",
      id: i.id,
      label: i.label,
      kindLabel: itemLabel,
    })),
    example: items.length ? "(ash, misty) & gym" : "(ash, misty) & mystic",
    extraIcon: (chip) => (chip.kind === "item" ? itemIcon : null),
  });
  const { chips, query } = base;

  const target = (a: A, item?: SearchItem): ChipTarget => ({
    ...base.accountTarget(a),
    text: [...base.accountText(a), ...(item?.text ?? [])],
    hasTag: (id) => id === item?.id,
  });

  return {
    box: base.box,
    filtering: base.filtering,
    pickedAccounts: base.pickedAccounts,
    /** Whether an item or text chip, or typed text, is picking items. */
    searchesItems: searchesPokemon(chips, query),
    /** Every chip widens (for pages that are only accounts). */
    matches: (a: A) => matchesChips(target(a), chips, query),
    /** The account passes the account, group and team chips. */
    matchesAccount: (a: A) => matchesAccount(base.accountTarget(a), chips),
    /** The item passes the item and text chips for this account (text also finds the account). */
    matchesItem: (a: A, item: SearchItem) => matchesPokemon(target(a, item), chips, query),
  };
}
