"use client";

import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { NoteFieldsFragment } from "@/gql/graphql";
import type { BattleRating } from "@/lib/battle";
import { BATTLE_FLAGS, ownedPokemon } from "@/lib/owned-pokemon";
import { TYPE_INFO, type PokemonType } from "@/lib/pokemon-types";
import { SetBattlePartyMutation } from "../operations";
import { Dialog } from "./Dialog";
import { AddNoteForm, NoteItem } from "./Notes";
import {
  baseName,
  FlagToggles,
  OwnedPokemonLabel,
  toInput,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { detailsProblem, OwnedPokemonDetails } from "./OwnedPokemonDetails";
import { PokemonPicker } from "./PokemonPicker";
import { Alert, button } from "./ui";

export type PokemonDetailsTarget = {
  account: { id: string; name: string };
  type: PokemonType;
  rating: BattleRating | null;
  /** The party this Pokémon belongs to (or will, once picked), so it saves back in place. */
  members: OwnedPokemonView[];
  index: number;
  /** The account's Battle notes, to pick this Pokémon's own out of. */
  notes: NoteFieldsFragment[];
};

/**
 * One Pokémon's tags and full details (level, IVs, CP and moves), always expanded and editable:
 * the same fields as a party member in BattlePartyDialog, for one Pokémon at a time, plus notes
 * of its own. Opened by clicking its card, or an empty slot to add one, on the account card in a
 * type's Battle Parties view.
 */
export function PokemonDetailsDialog({
  target,
  onClose,
}: {
  target: PokemonDetailsTarget | null;
  onClose: () => void;
}) {
  const saveRef = useRef<() => void>(null);
  const pokemon = target ? (target.members[target.index] ?? null) : null;
  return (
    <Dialog
      open={!!target}
      onClose={onClose}
      wide
      title={pokemon ? baseName(pokemon) : "Add Pokémon"}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={button.save} onClick={() => saveRef.current?.()}>
            Save
          </button>
        </>
      }
    >
      {target && (
        <PokemonEditor
          key={`${target.account.id}:${target.type}:${target.index}`}
          target={target}
          pokemon={pokemon}
          onClose={onClose}
          saveRef={saveRef}
        />
      )}
    </Dialog>
  );
}

function PokemonEditor({
  target,
  pokemon,
  onClose,
  saveRef,
}: {
  target: PokemonDetailsTarget;
  pokemon: OwnedPokemonView | null;
  onClose: () => void;
  saveRef: RefObject<(() => void) | null>;
}) {
  // A Pokémon kept before notes existed has no id of its own yet: give it one straight away, so
  // notes have something to attach to.
  const [draft, setDraft] = useState(() =>
    pokemon && !pokemon.id ? { ...pokemon, id: crypto.randomUUID() } : pokemon,
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [save, { loading }] = useMutation(SetBattlePartyMutation);

  function saveMembers(members: OwnedPokemonView[]) {
    return save({
      variables: {
        accountId: target.account.id,
        type: target.type,
        members: members.map(toInput),
        rating: target.rating,
      },
    });
  }

  useEffect(() => {
    if (pokemon && !pokemon.id && draft) {
      void saveMembers(target.members.map((m, i) => (i === target.index ? draft : m)));
    }
    // Runs once, to quietly persist the backfilled id above: this component remounts (new `key`)
    // whenever the Pokémon being edited changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSave() {
    if (loading) return;
    setProblem(null);
    if (!draft) {
      setProblem("Pick a Pokémon first");
      return;
    }
    const issue = detailsProblem(draft);
    if (issue) {
      setProblem(issue);
      return;
    }
    const members = pokemon
      ? target.members.map((m, i) => (i === target.index ? draft : m))
      : [...target.members, draft];
    try {
      await saveMembers(members);
      onClose();
    } catch (err) {
      setProblem(`Couldn't save: ${(err as Error).message}`);
    }
  }

  useEffect(() => {
    saveRef.current = onSave;
  });

  const ownNotes = target.notes.filter((n) => n.ownedPokemonId === draft?.id);

  return (
    <div className="flex flex-col gap-4">
      {!pokemon && (
        <PokemonPicker
          label="Pokémon"
          value={draft?.pokemon ?? null}
          type={target.type}
          placeholder={`Search ${TYPE_INFO[target.type].label} Pokémon`}
          autoFocus
          onChange={(picked) =>
            setDraft(
              picked
                ? { ...ownedPokemon(picked.id), id: crypto.randomUUID(), pokemon: picked }
                : null,
            )
          }
        />
      )}
      {draft && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <OwnedPokemonLabel pokemon={draft} />
            <FlagToggles pokemon={draft} flags={BATTLE_FLAGS} onChange={setDraft} />
          </div>
          <OwnedPokemonDetails pokemon={draft} onChange={setDraft} />
        </>
      )}
      {problem && <Alert tone="error">{problem}</Alert>}

      {pokemon && draft?.id && (
        <section className="flex flex-col gap-3" aria-labelledby="pokemon-notes-heading">
          <h3 id="pokemon-notes-heading" className="text-sm font-medium">
            Notes
          </h3>
          <AddNoteForm accountId={target.account.id} tab="BATTLE" ownedPokemonId={draft.id} />
          {ownNotes.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Notes">
              {ownNotes.map((note) => (
                <NoteItem key={note.id} note={note} />
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm">No notes on this Pokémon yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
