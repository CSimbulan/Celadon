"use client";

// An owned Pokémon (src/lib/owned-pokemon.ts) on screen: its picture, name and tags, with
// toggles to change the tags. Battle parties use it first; the other trackers reuse it.

import type { OwnedPokemonFieldsFragment } from "@/gql/graphql";
import {
  FLAG_LABELS,
  flagsOf,
  OWNED_POKEMON_FLAGS,
  setFlag,
  type OwnedPokemon,
  type OwnedPokemonFlag,
} from "@/lib/owned-pokemon";
import { displayName, formLabel } from "@/lib/pokemon";
import type { PickedPokemon } from "./PokemonPicker";
import { PokemonAvatar } from "./PokemonBadges";

/** An owned Pokémon with the details the screen needs (`pokemon` is null if unknown). */
export type OwnedPokemonView = OwnedPokemon & { pokemon: PickedPokemon | null };

const tagsOf = (p: OwnedPokemon) =>
  Object.fromEntries(OWNED_POKEMON_FLAGS.map((f) => [f, !!p[f]])) as Record<
    OwnedPokemonFlag,
    boolean
  >;

/** Strip GraphQL's extra fields, keeping what the screen and the mutation need. */
export const toView = (p: OwnedPokemonFieldsFragment): OwnedPokemonView => ({
  pokemonId: p.pokemonId,
  ...tagsOf(p),
  pokemon: p.pokemon ?? null,
});

/** The mutation's input: just the id and the tags. */
export const toInput = (p: OwnedPokemon): OwnedPokemon => ({
  pokemonId: p.pokemonId,
  ...tagsOf(p),
});

/** "Raichu (Alola)", or the id as words when the Pokémon isn't known ("SOME_FORM" → "Some Form"). */
export const baseName = (p: OwnedPokemonView): string =>
  p.pokemon ? displayName(p.pokemon) : (formLabel("", p.pokemonId) ?? p.pokemonId);

const SUFFIX_FLAGS: OwnedPokemonFlag[] = ["dynamax", "gigantamax", "background"];

/**
 * "Mega Charizard", "Shiny Lucky Ho-Oh", "Lapras (Gigantamax, Background)": the name with its
 * tags, out of `flags` (default: all of them).
 */
export function ownedName(
  p: OwnedPokemonView,
  flags: readonly OwnedPokemonFlag[] = OWNED_POKEMON_FLAGS,
): string {
  const on = flagsOf(p).filter((f) => flags.includes(f));
  const prefix = on.filter((f) => !SUFFIX_FLAGS.includes(f)).map((f) => FLAG_LABELS[f]);
  const suffix = on.filter((f) => SUFFIX_FLAGS.includes(f)).map((f) => FLAG_LABELS[f]);
  return [...prefix, baseName(p)].join(" ") + (suffix.length ? ` (${suffix.join(", ")})` : "");
}

/** The tags that are on (out of `flags`) as small chips. */
export function FlagBadges({
  pokemon,
  flags = OWNED_POKEMON_FLAGS,
}: {
  pokemon: OwnedPokemon;
  flags?: readonly OwnedPokemonFlag[];
}) {
  return (
    <>
      {flagsOf(pokemon)
        .filter((f) => flags.includes(f))
        .map((f) => (
          <span
            key={f}
            className="border-blue-text/40 text-blue-text rounded border px-1 text-[11px] font-medium"
          >
            {FLAG_LABELS[f]}
          </span>
        ))}
    </>
  );
}

/** One toggle per tag in `flags`; turning one on turns off the ones it can't go with. */
export function FlagToggles<T extends OwnedPokemon>({
  pokemon,
  onChange,
  flags,
}: {
  pokemon: T;
  onChange: (next: T) => void;
  flags: readonly OwnedPokemonFlag[];
}) {
  const toggle = (f: OwnedPokemonFlag) => onChange(setFlag(pokemon, f, !pokemon[f]) as T);
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Tags">
      {flags.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={pokemon[f]}
          onClick={() => toggle(f)}
          className={
            "rounded-full border px-2 py-0.5 text-xs font-medium transition-colors " +
            (pokemon[f]
              ? "border-blue-text/40 bg-celadon-blue text-on-blue"
              : "border-border text-muted hover:text-foreground")
          }
        >
          {FLAG_LABELS[f]}
        </button>
      ))}
    </div>
  );
}

/** Picture and name of an owned Pokémon (without its tags, which show beside it). */
export function OwnedPokemonLabel({ pokemon }: { pokemon: OwnedPokemonView }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {pokemon.pokemon ? (
        <PokemonAvatar pokemon={pokemon.pokemon} size={32} />
      ) : (
        <span aria-hidden className="bg-highlight size-8 shrink-0 rounded-full" />
      )}
      <span className="truncate text-sm font-medium">{baseName(pokemon)}</span>
    </span>
  );
}
