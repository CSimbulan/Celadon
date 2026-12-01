"use client";

import { useMutation } from "@apollo/client/react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { BATTLE_RATINGS, PARTY_MAX, RATING_INFO, type BattleRating } from "@/lib/battle";
import { BATTLE_FLAGS, ownedPokemon } from "@/lib/owned-pokemon";
import { TYPE_INFO, type PokemonType } from "@/lib/pokemon-types";
import { SetBattlePartyMutation } from "../operations";
import { Dialog } from "./Dialog";
import {
  baseName,
  FlagToggles,
  OwnedPokemonLabel,
  ownedName,
  toInput,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { PokemonPicker } from "./PokemonPicker";
import { Alert, button } from "./ui";

export type PartyTarget = {
  account: { id: string; name: string };
  type: PokemonType;
  members: OwnedPokemonView[];
  rating: BattleRating | null;
};

/**
 * Edit one account's party for one type: add attackers (the picker offers that type unless "Show
 * all types" is ticked), tag them, reorder or remove them, and rate the party. Saves on Save.
 */
export function BattlePartyDialog({
  target,
  onClose,
}: {
  target: PartyTarget | null;
  onClose: () => void;
}) {
  // The editor puts its save function here, for the Save button in the dialog's action row.
  const saveRef = useRef<() => void>(null);
  return (
    <Dialog
      open={!!target}
      onClose={onClose}
      wide
      title={target ? `${target.account.name} · ${TYPE_INFO[target.type].label} Party` : ""}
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
      {/* Keyed so each party starts from its saved state. */}
      {target && (
        <PartyEditor
          key={`${target.account.id}:${target.type}`}
          target={target}
          onClose={onClose}
          saveRef={saveRef}
        />
      )}
    </Dialog>
  );
}

const RATING_CHOICES: { value: BattleRating | null; label: string }[] = [
  { value: null, label: "Not Rated" },
  ...BATTLE_RATINGS.map((r) => ({ value: r, label: RATING_INFO[r].label })),
];

function PartyEditor({
  target,
  onClose,
  saveRef,
}: {
  target: PartyTarget;
  onClose: () => void;
  saveRef: RefObject<(() => void) | null>;
}) {
  const [members, setMembers] = useState(target.members);
  const [rating, setRating] = useState(target.rating);
  const [allTypes, setAllTypes] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [save, { loading }] = useMutation(SetBattlePartyMutation);
  const full = members.length >= PARTY_MAX;
  const typeLabel = TYPE_INFO[target.type].label;

  const replace = (i: number, next: OwnedPokemonView) =>
    setMembers((ms) => ms.map((m, j) => (j === i ? next : m)));
  const move = (i: number, by: number) =>
    setMembers((ms) => {
      const next = [...ms];
      [next[i], next[i + by]] = [next[i + by]!, next[i]!];
      return next;
    });

  async function onSave() {
    if (loading) return;
    setProblem(null);
    try {
      await save({
        variables: {
          accountId: target.account.id,
          type: target.type,
          members: members.map(toInput),
          rating,
        },
      });
      onClose();
    } catch (err) {
      setProblem(`Couldn't save the party: ${(err as Error).message}`);
    }
  }

  useEffect(() => {
    saveRef.current = onSave;
  });

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Rating</legend>
        <div className="flex flex-wrap gap-2">
          {RATING_CHOICES.map((choice) => {
            const info = choice.value ? RATING_INFO[choice.value] : null;
            const checked = rating === choice.value;
            return (
              <label
                key={choice.label}
                className={
                  "has-focus-visible:outline-foreground cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium has-focus-visible:outline-2 " +
                  (checked ? "border-foreground/50" : "border-border text-muted")
                }
                style={checked && info ? { background: info.background, color: info.text } : {}}
              >
                <input
                  type="radio"
                  name="rating"
                  className="sr-only"
                  checked={checked}
                  onChange={() => setRating(choice.value)}
                />
                {choice.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <section className="flex flex-col gap-2" aria-labelledby="party-heading">
        <h3 id="party-heading" className="text-sm font-medium">
          Pokémon ({members.length} of {PARTY_MAX})
        </h3>
        {members.length > 0 ? (
          <ol className="border-border divide-border divide-y rounded-xl border" aria-label="Party">
            {members.map((m, i) => (
              <li key={i} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <OwnedPokemonLabel pokemon={m} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <FlagToggles
                    pokemon={m}
                    flags={BATTLE_FLAGS}
                    onChange={(next) => replace(i, next)}
                  />
                  <div className="flex shrink-0">
                    <IconButton
                      label={`Move ${baseName(m)} Up`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={15} aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Move ${baseName(m)} Down`}
                      disabled={i === members.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={15} aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Remove ${baseName(m)}`}
                      onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))}
                    >
                      <X size={15} aria-hidden />
                    </IconButton>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted text-sm">No Pokémon yet. Add up to {PARTY_MAX} below.</p>
        )}
      </section>

      {full ? (
        <p className="text-muted text-sm" role="status">
          The party is full. Remove a Pokémon to add another.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <PokemonPicker
            label="Add Pokémon"
            value={null}
            type={allTypes ? undefined : target.type}
            placeholder={allTypes ? "Search every type" : `Search ${typeLabel} Pokémon`}
            onChange={(picked) => {
              if (picked)
                setMembers((ms) => [...ms, { ...ownedPokemon(picked.id), pokemon: picked }]);
            }}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={allTypes}
              onChange={(e) => setAllTypes(e.target.checked)}
            />
            Show all types
          </label>
        </div>
      )}

      {problem && <Alert tone="error">{problem}</Alert>}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="text-muted hover:text-foreground grid size-8 place-items-center rounded-md disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/** A one-line summary of a party for lists: "Mega Charizard, Ho-Oh". */
export const partySummary = (members: OwnedPokemonView[]) =>
  members.map((m) => ownedName(m, BATTLE_FLAGS)).join(", ");
