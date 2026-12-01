"use client";

import { useQuery } from "@apollo/client/react";
import { Plus, StickyNote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { BattlePartiesQuery as BattlePartiesData } from "@/gql/graphql";
import { BATTLE_RATINGS, needsWork, PARTY_MAX, RATING_INFO, type BattleRating } from "@/lib/battle";
import { POKEMON_TYPES, TYPE_INFO, typeSlug, type PokemonType } from "@/lib/pokemon-types";
import { sortByPosition } from "@/lib/position";
import { BattlePartiesQuery } from "../operations";
import { BattlePartyDialog, partySummary, type PartyTarget } from "./BattlePartyDialog";
import { NotesDialog } from "./Notes";
import { toView } from "./OwnedPokemon";
import { TypeBadge } from "./PokemonBadges";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";

type Account = BattlePartiesData["me"]["accounts"][number];

/** An account's party for a type, empty and unrated when there's none saved. */
function partyOf(account: Account, type: PokemonType): PartyTarget {
  const saved = account.battleParties.find((p) => p.type === type);
  return {
    account,
    type,
    members: saved?.members.map(toView) ?? [],
    rating: saved?.rating ?? null,
    notes: account.notes.filter((n) => n.tab === "BATTLE"),
  };
}

export const ratingLabel = (rating: BattleRating | null) =>
  rating ? RATING_INFO[rating].label : "Not rated";

/** "Fire party for Ash", the name tests and screen readers use for a party's button. */
const partyName = (p: PartyTarget) => `${TYPE_INFO[p.type].label} party for ${p.account.name}`;

/** "2 of 6 Pokémon, OK" */
const partyDetails = (p: PartyTarget) =>
  `${p.members.length} of ${PARTY_MAX} Pokémon, ${ratingLabel(p.rating)}`;

/** Colors for a party's rating; unrated parties use the surface with a dashed border. */
export function ratingStyle(rating: BattleRating | null) {
  if (!rating) return { className: "border-dashed border-border text-muted", style: {} };
  const info = RATING_INFO[rating];
  return {
    className: "border-transparent",
    style: { background: info.background, color: info.text },
  };
}

/**
 * Battle Parties: for each account, its best attackers of each of the 18 types, rated by hand.
 * Wider screens show a heatmap of accounts against types; phones show one account's 18 parties.
 * Tapping a party opens its editor. "Needs Work Only" fades (grid) or hides (list) the rest.
 */
export function BattleParties() {
  const { data, loading, error } = useQuery(BattlePartiesQuery);
  const [editing, setEditing] = useState<{ accountId: string; type: PokemonType } | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onlyNeedsWork, setOnlyNeedsWork] = useState(false);

  const me = data?.me;
  const accounts = sortByPosition(me?.accounts ?? []);
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0];
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;
  const editingAccount = editing && accounts.find((a) => a.id === editing.accountId);
  const target = editingAccount ? partyOf(editingAccount, editing.type) : null;

  const allParties = accounts.flatMap((a) => POKEMON_TYPES.map((t) => partyOf(a, t)));
  const needingWork = allParties.filter((p) => needsWork(p.rating)).length;

  const notesButton = (account: Account) => {
    const open = account.notes.filter((n) => n.tab === "BATTLE" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Battle notes for ${account.name}${open ? ` (${open} open)` : ""}`}
        className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
      >
        <StickyNote size={15} aria-hidden />
        {open > 0 && <span className="text-foreground text-xs font-semibold">{open}</span>}
      </button>
    );
  };

  const teamEmblem = (account: Account) => <TeamEmblem team={account.team} />;

  const open = (p: PartyTarget) => setEditing({ accountId: p.account.id, type: p.type });

  /** A type's badge as a link to that type's parties, one card per account. */
  const typeLink = (type: PokemonType) => (
    <Link
      href={`/battle/${typeSlug(type)}`}
      aria-label={`Compare ${TYPE_INFO[type].label} parties`}
      title={`Compare ${TYPE_INFO[type].label} parties`}
      className="inline-block rounded ring-offset-1 hover:ring-2 hover:ring-foreground/40"
    >
      <TypeBadge type={type} size={22} />
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Battle Parties</h1>
        <p className="text-muted mt-1 text-sm">
          Your best attackers of each type, per account. Tap a party to change it and rate it, or a
          type to compare every account&apos;s party for it.
        </p>
      </div>

      {error && <Alert tone="error">Couldn&apos;t load the parties: {error.message}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the parties…
        </div>
      ) : me && accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">
            Battle parties are kept per account, one for each type.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
        </div>
      ) : me ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p className="text-sm" role="status">
              <span className="font-semibold">{needingWork}</span> of {allParties.length}{" "}
              {allParties.length === 1 ? "party needs" : "parties need"} work
            </p>
            <button
              type="button"
              aria-pressed={onlyNeedsWork}
              onClick={() => setOnlyNeedsWork((v) => !v)}
              className={
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
                (onlyNeedsWork
                  ? "border-blue-text/40 bg-celadon-blue text-on-blue"
                  : "border-border text-foreground hover:bg-highlight")
              }
            >
              Needs Work Only
            </button>
            <ul className="flex flex-wrap items-center gap-2 text-xs" aria-label="Ratings">
              {[null, ...BATTLE_RATINGS].map((r) => {
                const { className, style } = ratingStyle(r);
                return (
                  <li
                    key={r ?? "none"}
                    className={`rounded-full border px-2 py-0.5 font-medium ${className}`}
                    style={style}
                  >
                    {ratingLabel(r)}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Wider screens: accounts against types. */}
          <div className="border-border bg-surface hidden overflow-x-auto rounded-xl border md:block">
            <table className="border-collapse text-sm">
              <thead>
                <tr>
                  <th className="bg-surface sticky left-0 z-[1]" />
                  {POKEMON_TYPES.map((type) => (
                    <th key={type} scope="col" className="px-0.5 py-2 text-center">
                      {typeLink(type)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id} className="border-border border-t">
                    <th
                      scope="row"
                      className="bg-surface sticky left-0 z-[1] px-3 py-1.5 text-left font-medium whitespace-nowrap"
                    >
                      <span className="flex items-center gap-2">
                        {teamEmblem(account)}
                        <span className="max-w-40 truncate">{account.name}</span>
                        {notesButton(account)}
                      </span>
                    </th>
                    {POKEMON_TYPES.map((type) => {
                      const party = partyOf(account, type);
                      const { className, style } = ratingStyle(party.rating);
                      const faded = onlyNeedsWork && !needsWork(party.rating);
                      return (
                        <td key={type} className="px-0.5 py-1.5 text-center">
                          <button
                            type="button"
                            aria-label={partyName(party)}
                            title={`${partyName(party)}: ${partyDetails(party)}${party.members.length ? `\n${partySummary(party.members)}` : ""}`}
                            onClick={() => open(party)}
                            className={`mx-auto grid size-10 place-items-center rounded-lg border text-sm font-semibold tabular-nums transition-opacity ${className} ${faded ? "opacity-25 hover:opacity-100" : ""}`}
                            style={style}
                          >
                            {party.members.length > 0 ? (
                              party.members.length
                            ) : (
                              <Plus size={14} aria-hidden />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one account's 18 parties. */}
          {selected && (
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-end gap-2">
                <div className="flex flex-1 flex-col gap-1">
                  <label htmlFor="battle-account" className="text-sm font-medium">
                    Account
                  </label>
                  <select
                    id="battle-account"
                    value={selected.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="border-border bg-surface rounded-lg border px-3 py-2.5 text-base"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                {notesButton(selected)}
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-medium">Compare Accounts</p>
                <div className="flex flex-wrap gap-1.5">
                  {POKEMON_TYPES.map((type) => (
                    <span key={type}>{typeLink(type)}</span>
                  ))}
                </div>
              </div>
              <ul className="border-border bg-surface divide-border divide-y rounded-xl border">
                {POKEMON_TYPES.map((type) => partyOf(selected, type))
                  .filter((p) => !onlyNeedsWork || needsWork(p.rating))
                  .map((party) => {
                    const { className, style } = ratingStyle(party.rating);
                    return (
                      <li key={party.type}>
                        <button
                          type="button"
                          aria-label={partyName(party)}
                          onClick={() => open(party)}
                          className="hover:bg-highlight flex w-full items-center gap-3 px-3 py-2.5 text-left"
                        >
                          <span className="w-20 shrink-0">
                            <TypeBadge type={party.type} label />
                          </span>
                          <span className="text-muted min-w-0 flex-1 truncate text-sm">
                            {party.members.length > 0 ? partySummary(party.members) : "Empty"}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${className}`}
                            style={style}
                          >
                            {ratingLabel(party.rating)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          )}
        </>
      ) : null}

      <BattlePartyDialog target={target} onClose={() => setEditing(null)} />
      <NotesDialog account={notesAccount} tab="BATTLE" onClose={() => setNotesFor(null)} />
    </div>
  );
}
