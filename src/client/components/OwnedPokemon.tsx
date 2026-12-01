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

/** Strip GraphQL's extra fields, keeping what the screen and the mutation need. */
export function toView(p: OwnedPokemonFieldsFragment): OwnedPokemonView {
  return {
    pokemonId: p.pokemonId,
    shadow: p.shadow,
    purified: p.purified,
    mega: p.mega,
    dynamax: p.dynamax,
    gigantamax: p.gigantamax,
    pokemon: p.pokemon ?? null,
  };
}

/** The mutation's input: just the id and the tags. */
export const toInput = (p: OwnedPokemonView): OwnedPokemon => ({
  pokemonId: p.pokemonId,
  shadow: p.shadow,
  purified: p.purified,
  mega: p.mega,
  dynamax: p.dynamax,
  gigantamax: p.gigantamax,
});

/** "Raichu (Alola)", or the id as words when the Pokémon isn't known ("SOME_FORM" → "Some Form"). */
export const baseName = (p: OwnedPokemonView): string =>
  p.pokemon ? displayName(p.pokemon) : (formLabel("", p.pokemonId) ?? p.pokemonId);

/** "Mega Charizard", "Shadow Ho-Oh", "Lapras (Gigantamax)": the name with its tags. */
export function ownedName(p: OwnedPokemonView): string {
  const name = baseName(p);
  const prefix = flagsOf(p)
    .filter((f) => f !== "dynamax" && f !== "gigantamax")
    .map((f) => FLAG_LABELS[f]);
  const suffix = p.gigantamax ? " (Gigantamax)" : p.dynamax ? " (Dynamax)" : "";
  return [...prefix, name].join(" ") + suffix;
}

/** One toggle per tag; turning one on turns off the ones it can't go with. */
export function FlagToggles<T extends OwnedPokemon>({
  pokemon,
  onChange,
}: {
  pokemon: T;
  onChange: (next: T) => void;
}) {
  const toggle = (f: OwnedPokemonFlag) => onChange(setFlag(pokemon, f, !pokemon[f]) as T);
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Tags">
      {OWNED_POKEMON_FLAGS.map((f) => (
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
