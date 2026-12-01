"use client";

import { useQuery } from "@apollo/client/react";
import { ArrowLeft, Pencil, StickyNote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { BattlePartiesQuery as BattlePartiesData } from "@/gql/graphql";
import { PARTY_MAX, RATING_INFO } from "@/lib/battle";
import { BATTLE_FLAGS } from "@/lib/owned-pokemon";
import { POKEMON_TYPES, TYPE_INFO, typeSlug, type PokemonType } from "@/lib/pokemon-types";
import { TEAM_INFO } from "@/lib/teams";
import { BattlePartiesQuery } from "../operations";
import { BattlePartyDialog, type PartyTarget } from "./BattlePartyDialog";
import { NotesDialog } from "./Notes";
import { baseName, detailsSummary, FlagBadges, toView } from "./OwnedPokemon";
import { PokemonAvatar, TypeBadge } from "./PokemonBadges";
import { Alert, button } from "./ui";

type Account = BattlePartiesData["me"]["accounts"][number];

function partyOf(account: Account, type: PokemonType): PartyTarget {
  const saved = account.battleParties.find((p) => p.type === type);
  return {
    account,
    type,
    members: saved?.members.map(toView) ?? [],
    rating: saved?.rating ?? null,
  };
}

/**
 * One type's parties across every account (/battle/fire): a card per account with its six slots,
 * empty ones dashed. The type chips switch type; "Edit Party" opens that party's editor.
 */
export function BattleTypeView({ type }: { type: PokemonType }) {
  const { data, loading, error } = useQuery(BattlePartiesQuery);
  const [editing, setEditing] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);

  const me = data?.me;
  const accounts = me?.accounts ?? [];
  const label = TYPE_INFO[type].label;
  const editingAccount = accounts.find((a) => a.id === editing);
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/battle"
          className="text-blue-text inline-flex items-center gap-1 self-start text-sm font-medium hover:underline"
        >
          <ArrowLeft size={15} aria-hidden />
          All Types
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <span aria-hidden className="flex">
            <TypeBadge type={type} />
          </span>
          {label} Parties
        </h1>
        <nav aria-label="Types" className="flex flex-wrap gap-1.5">
          {POKEMON_TYPES.map((t) => (
            <Link
              key={t}
              href={`/battle/${typeSlug(t)}`}
              aria-current={t === type ? "page" : undefined}
              aria-label={`${TYPE_INFO[t].label} parties`}
              className={
                "rounded ring-offset-1 " +
                (t === type
                  ? "ring-foreground ring-2"
                  : "opacity-70 hover:opacity-100 hover:ring-2 hover:ring-foreground/40")
              }
            >
              <TypeBadge type={t} />
            </Link>
          ))}
        </nav>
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
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Accounts">
          {accounts.map((account) => {
            const party = partyOf(account, type);
            const rating = party.rating ? RATING_INFO[party.rating] : null;
            const slots = Array.from({ length: PARTY_MAX }, (_, i) => party.members[i] ?? null);
            const openNotes = account.notes.filter((n) => n.tab === "BATTLE" && !n.done).length;
            return (
              <li
                key={account.id}
                aria-label={account.name}
                className="border-border bg-surface flex flex-col gap-2 rounded-xl border p-3"
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: TEAM_INFO[account.team].background }}
                  />
                  <h2 className="min-w-0 flex-1 truncate font-semibold">{account.name}</h2>
                  <button
                    type="button"
                    onClick={() => setNotesFor(account.id)}
                    aria-label={`Battle notes for ${account.name}${openNotes ? ` (${openNotes} open)` : ""}`}
                    className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
                  >
                    <StickyNote size={15} aria-hidden />
                    {openNotes > 0 && (
                      <span className="text-foreground text-xs font-semibold">{openNotes}</span>
                    )}
                  </button>
                  <span
                    className={
                      "shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium " +
                      (rating ? "border-transparent" : "border-border text-muted border-dashed")
                    }
                    style={rating ? { background: rating.background, color: rating.text } : {}}
                  >
                    {rating?.label ?? "Not rated"}
                  </span>
                </div>
                <ol className="grid grid-cols-2 gap-1.5" aria-label={`${account.name}'s party`}>
                  {slots.map((m, i) =>
                    m ? (
                      <li
                        key={i}
                        className="border-border bg-background/40 flex min-w-0 items-start gap-2 rounded-lg border px-2 py-1.5"
                        title={baseName(m)}
                      >
                        {m.pokemon ? (
                          <PokemonAvatar pokemon={m.pokemon} size={30} />
                        ) : (
                          <span
                            aria-hidden
                            className="bg-highlight size-[30px] shrink-0 rounded-full"
                          />
                        )}
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-medium">{baseName(m)}</span>
                          <span className="flex flex-wrap gap-0.5">
                            <FlagBadges pokemon={m} flags={BATTLE_FLAGS} />
                          </span>
                          {detailsSummary(m) && (
                            <span className="text-muted text-[11px] leading-snug break-words">
                              {detailsSummary(m)}
                            </span>
                          )}
                        </span>
                      </li>
                    ) : (
                      <li
                        key={i}
                        aria-label="Empty slot"
                        className="border-border text-muted grid min-h-[46px] place-items-center rounded-lg border border-dashed text-xs"
                      >
                        Empty
                      </li>
                    ),
                  )}
                </ol>
                <button
                  type="button"
                  onClick={() => setEditing(account.id)}
                  aria-label={`Edit ${label} party for ${account.name}`}
                  className="text-blue-text hover:bg-highlight inline-flex items-center justify-center gap-1.5 self-end rounded-md px-2 py-1 text-sm font-medium"
                >
                  <Pencil size={14} aria-hidden />
                  Edit Party
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <BattlePartyDialog
        target={editingAccount ? partyOf(editingAccount, type) : null}
        onClose={() => setEditing(null)}
      />
      <NotesDialog account={notesAccount} tab="BATTLE" onClose={() => setNotesFor(null)} />
    </div>
  );
}
