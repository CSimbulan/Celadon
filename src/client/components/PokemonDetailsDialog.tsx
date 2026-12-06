"use client";

import { useMutation } from "@apollo/client/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { NoteFieldsFragment } from "@/gql/graphql";
import { partyTypeLabel, pickerType, type BattleRating, type PartyType } from "@/lib/battle";
import { ownedPokemon, PARTY_FLAGS } from "@/lib/owned-pokemon";
import { CreateNoteMutation, SetBattlePartyMutation } from "../operations";
import { pokemonDetailsHelp } from "../help/battle";
import { Dialog } from "./Dialog";
import {
  AddNoteButton,
  draftExtras,
  NoteItem,
  PendingNotes,
  useReportUnsaved,
  useUnsavedNotesGuard,
  type NoteDraft,
} from "./Notes";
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
  type: PartyType;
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
  const { guard, requestClose, confirm } = useUnsavedNotesGuard(onClose);
  const pokemon = target ? (target.members[target.index] ?? null) : null;
  return (
    <Dialog
      open={!!target}
      onClose={requestClose}
      wide
      title={pokemon ? baseName(pokemon) : "Add Pokémon"}
      help={pokemonDetailsHelp(!pokemon)}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={requestClose}>
            Cancel
          </button>
          <button type="button" className={button.save} onClick={() => saveRef.current?.()}>
            Save
          </button>
        </>
      }
    >
      {target &&
        guard(
          <PokemonEditor
            key={`${target.account.id}:${target.type}:${target.index}`}
            target={target}
            pokemon={pokemon}
            onClose={requestClose}
            onSaved={onClose}
            saveRef={saveRef}
          />,
        )}
      {confirm}
    </Dialog>
  );
}

function PokemonEditor({
  target,
  pokemon,
  onClose,
  onSaved,
  saveRef,
}: {
  target: PokemonDetailsTarget;
  pokemon: OwnedPokemonView | null;
  onClose: () => void;
  /** Closes without asking, once a new Pokémon and its note are saved. */
  onSaved: () => void;
  saveRef: RefObject<(() => void) | null>;
}) {
  // A Pokémon kept before notes existed has no id of its own yet: give it one straight away, so
  // notes have something to attach to.
  const [draft, setDraft] = useState(() =>
    pokemon && !pokemon.id ? { ...pokemon, id: crypto.randomUUID() } : pokemon,
  );
  const [problem, setProblem] = useState<string | null>(null);
  // An edit clears the last save's complaint; the next Save checks again.
  const change = (next: typeof draft) => {
    setDraft(next);
    setProblem(null);
  };
  // Every Pokémon can be picked; the checkbox narrows the search to the party's type.
  const [onlyType, setOnlyType] = useState(false);
  const searchType = onlyType ? pickerType(target.type) : undefined;
  // Notes written while adding a new Pokémon, created once the Pokémon is saved. Each one leaves
  // the list as it's created, so a failure leaves only the rest to retry.
  const [notes, setNotes] = useState<NoteDraft[]>([]);
  // Set once a new Pokémon is in the party, so retrying a failed note doesn't add it twice.
  const [added, setAdded] = useState(false);
  const [save, { loading }] = useMutation(SetBattlePartyMutation);
  const [createNote, { loading: creatingNote }] = useMutation(CreateNoteMutation);
  useReportUnsaved(!pokemon && notes.length > 0);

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
    if (loading || creatingNote) return;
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
      if (!added) {
        await saveMembers(members);
        if (!pokemon) setAdded(true);
      }
    } catch (err) {
      setProblem(`Couldn't save: ${(err as Error).message}`);
      return;
    }
    if (!pokemon && draft.id) {
      // Each was checked when Add Note saved it.
      for (const [i, note] of notes.entries()) {
        try {
          await createNote({
            variables: {
              accountId: target.account.id,
              tab: "BATTLE",
              subTab: target.type,
              text: note.text,
              priority: note.high ? "HIGH" : "NORMAL",
              ...draftExtras(note),
              ownedPokemonId: draft.id,
            },
          });
        } catch (err) {
          const left = notes.length - i;
          setNotes(notes.slice(i));
          setProblem(
            `Added the Pokémon, but couldn't save ${left === 1 ? "a note" : `${left} notes`}: ` +
              (err as Error).message,
          );
          return;
        }
      }
    }
    // A new Pokémon's notes were just saved with it; an existing one's Add Note may still hold
    // an unsaved note, so that close asks first.
    if (pokemon) onClose();
    else onSaved();
  }

  useEffect(() => {
    saveRef.current = onSave;
  });

  const ownNotes = target.notes.filter((n) => n.ownedPokemonId === draft?.id);

  return (
    <div className="flex flex-col gap-4">
      {!pokemon && !added && (
        <div className="flex flex-col gap-2">
          <PokemonPicker
            label="Pokémon"
            value={draft?.pokemon ?? null}
            type={searchType}
            placeholder={
              searchType ? `Search ${partyTypeLabel(target.type)} Pokémon` : "Search every type"
            }
            autoFocus
            onChange={(picked) =>
              change(
                picked
                  ? { ...ownedPokemon(picked.id), id: crypto.randomUUID(), pokemon: picked }
                  : null,
              )
            }
          />
          {/* A Generic party has no type to narrow to. */}
          {pickerType(target.type) && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyType}
                onChange={(e) => setOnlyType(e.target.checked)}
              />
              Only {partyTypeLabel(target.type)} type
            </label>
          )}
        </div>
      )}
      {draft && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <OwnedPokemonLabel pokemon={draft} />
            <FlagToggles pokemon={draft} flags={PARTY_FLAGS} onChange={change} />
          </div>
          <OwnedPokemonDetails pokemon={draft} onChange={change} />
        </>
      )}
      {!pokemon && draft && (
        <section className="flex flex-col gap-3" aria-labelledby="pokemon-notes-heading">
          <h3 id="pokemon-notes-heading" className="text-sm font-medium">
            Notes
          </h3>
          <PendingNotes notes={notes} onChange={setNotes} hint="Saved with the Pokémon." />
        </section>
      )}
      {problem && <Alert tone="error">{problem}</Alert>}

      {pokemon && draft?.id && (
        <section className="flex flex-col gap-3" aria-labelledby="pokemon-notes-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="pokemon-notes-heading" className="text-sm font-medium">
              Notes
            </h3>
            <AddNoteButton
              accountId={target.account.id}
              tab="BATTLE"
              subTab={target.type}
              ownedPokemonId={draft.id}
              hint={`Saved to ${baseName(draft)} right away. You don't need to click Save on its details.`}
            />
          </div>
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
