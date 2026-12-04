"use client";

import { useState } from "react";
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

type SearchAccount = { id: string; name: string; team: Team; groupId: string | null };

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

const isDataFilter = (tag: string): tag is DataFilter =>
  (DATA_FILTERS as readonly string[]).includes(tag);

/** Whether a Pokémon has a tag (shiny…) or a flag from the data (legendary…). */
export function hasTag(p: OwnedPokemonView, tag: string): boolean {
  return isDataFilter(tag) ? !!p.pokemon?.[tag] : !!p[tag as OwnedPokemonFlag];
}

/**
 * The chip search for a page of accounts and their Pokémon: the box (accounts, groups, teams and
 * the page's tags), what's picked, and matchers. Pages lay out the results themselves: the Outbox
 * uses `matchesAny` (every chip widens); pages of accounts against Pokémon use `matchesAccount`
 * for the accounts and `matchesPokemon` for the Pokémon (see src/lib/search-chips.ts).
 */
export function useAccountSearch<A extends SearchAccount>({
  accounts,
  groups,
  groupInfo,
  flags,
  placeholder,
}: {
  /** The accounts the page shows (after its bulk switch), to suggest and to read names from. */
  accounts: readonly A[];
  groups: readonly { id: string; name: string }[];
  groupInfo: Map<string, GroupInfo>;
  /** The Pokémon tags the page uses. */
  flags: readonly OwnedPokemonFlag[];
  placeholder: string;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<SearchChip[]>([]);

  const groupName = (a: A) => (a.groupId && groupInfo.get(a.groupId)?.group.name) || "";
  const accountChips: SearchChip[] = accounts.map((a) => ({
    kind: "account",
    id: a.id,
    label: a.name,
    detail: groupName(a) || undefined,
  }));
  const groupChips: SearchChip[] = groups.map((g) => ({ kind: "group", id: g.id, label: g.name }));
  // Account and group chips follow what they name (a new name shows; a deleted or hidden one
  // drops out).
  const chips = picked.flatMap((c) =>
    c.kind === "account"
      ? accountChips.filter((a) => a.id === c.id)
      : c.kind === "group"
        ? groupChips.filter((g) => g.id === c.id)
        : [c],
  );

  const accountTarget = (a: A) => ({ accountId: a.id, groupId: a.groupId, team: a.team });
  /** What the text of a chip can find for one of an account's Pokémon. */
  const target = (a: A, p: OwnedPokemonView, extraText: string[] = []): ChipTarget => ({
    ...accountTarget(a),
    text: [
      ownedName(p),
      a.name,
      groupName(a),
      a.team !== "NONE" ? TEAM_INFO[a.team].label : "",
      ...DATA_FILTERS.filter((f) => p.pokemon?.[f]).map((f) => DATA_FILTER_LABELS[f]),
      ...extraText,
    ],
    dex: p.pokemon?.dex,
    hasTag: (tag) => hasTag(p, tag),
  });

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
      options={[...accountChips, ...groupChips, ...TEAM_CHIPS, ...tagChips(flags)]}
      chips={chips}
      onChipsChange={setPicked}
      query={query}
      onQueryChange={setQuery}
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
        ) : null;
      }}
    />
  );

  return {
    box,
    /** Whether anything is picked or typed (dragging to reorder is off meanwhile). */
    filtering: chips.length > 0 || query.trim() !== "",
    /** Whether a tag or text chip, or typed text, is picking Pokémon. */
    searchesPokemon: searchesPokemon(chips, query),
    pickedAccounts,
    /** Every chip widens: the account or the Pokémon can match (the Outbox). */
    matchesAny: (a: A, p: OwnedPokemonView, extraText?: string[]) =>
      matchesChips(target(a, p, extraText), chips, query),
    /** The account passes the account, group and team chips. */
    matchesAccount: (a: A) => matchesAccount(accountTarget(a), chips),
    /** The Pokémon passes the tag and text chips (text can also find the account's names). */
    matchesPokemon: (a: A, p: OwnedPokemonView, extraText?: string[]) =>
      matchesPokemon(target(a, p, extraText), chips, query),
  };
}
