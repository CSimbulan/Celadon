"use client";

// An owned Pokémon (src/lib/owned-pokemon.ts) on screen: its picture, name, tags and details,
// with toggles for the tags (the details editor is in OwnedPokemonDetails.tsx). Battle Parties
// and the Outbox (Trade Fodder) use it.

import type { OwnedPokemonFieldsFragment } from "@/gql/graphql";
import {
  DETAIL_FIELDS,
  FLAG_LABELS,
  flagsOf,
  OWNED_POKEMON_FLAGS,
  setFlag,
  type OwnedPokemon,
  type OwnedPokemonFlag,
  type PokemonDetails,
} from "@/lib/owned-pokemon";
import { displayName, formLabel, moveName } from "@/lib/pokemon";
import type { PickedPokemon } from "./PokemonPicker";
import { PokemonAvatar, TypeBadge } from "./PokemonBadges";
import { togglePill } from "./ui";

/** An owned Pokémon with the details the screen needs (`pokemon` is null if unknown). */
export type OwnedPokemonView = OwnedPokemon & { pokemon: PickedPokemon | null };

type Fields = Pick<OwnedPokemon, OwnedPokemonFlag> & Partial<PokemonDetails>;

/** The tags (false when missing) and details (null when missing) of `p`. */
const fieldsOf = (p: Fields) => ({
  ...(Object.fromEntries(OWNED_POKEMON_FLAGS.map((f) => [f, !!p[f]])) as Record<
    OwnedPokemonFlag,
    boolean
  >),
  ...(Object.fromEntries(DETAIL_FIELDS.map((f) => [f, p[f] ?? null])) as PokemonDetails),
});

/** Strip GraphQL's extra fields, keeping what the screen and the mutation need. */
export const toView = (p: OwnedPokemonFieldsFragment): OwnedPokemonView => ({
  pokemonId: p.pokemonId,
  id: p.id ?? null,
  ...fieldsOf(p),
  pokemon: p.pokemon ?? null,
});

/** The mutation's input: the species id, the stable id, the tags and the details. */
export const toInput = (p: OwnedPokemon): OwnedPokemon => ({
  pokemonId: p.pokemonId,
  id: p.id,
  ...fieldsOf(p),
});

/** A move as text: "Fire Spin" from a game id, or what was typed. */
export const moveLabel = (move: string) => (/^[A-Z0-9_]+$/.test(move) ? moveName(move) : move);

/**
 * The details in one line: "Lv 40 · CP 2,889 · 15/15/15 · Fire Spin · Blast Burn / Overheat".
 * Empty when none are entered.
 */
export function detailsSummary(p: Partial<PokemonDetails>): string {
  const ivs = [p.ivAttack, p.ivDefense, p.ivStamina];
  const charged = [p.chargedMove, p.chargedMove2].filter((m): m is string => !!m).map(moveLabel);
  return [
    p.level != null && `Lv ${p.level}`,
    p.cp != null && `CP ${p.cp.toLocaleString("en")}`,
    ivs.some((v) => v != null) && ivs.map((v) => v ?? "?").join("/"),
    p.fastMove && moveLabel(p.fastMove),
    charged.length > 0 && charged.join(" / "),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Raichu (Alola)", or the id as words when the Pokémon isn't known ("SOME_FORM" → "Some Form"). */
export const baseName = (p: {
  pokemonId: string;
  pokemon?: { name: string; form?: string | null } | null;
}): string =>
  p.pokemon
    ? displayName({ name: p.pokemon.name, form: p.pokemon.form ?? null })
    : (formLabel("", p.pokemonId) ?? p.pokemonId);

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

/**
 * One toggle per tag in `flags`; turning one on turns off the ones it can't go with. Background
 * follows the background picked in Details, so it's only here on a Pokémon tagged without one (from
 * before that), to turn it off.
 */
export function FlagToggles<T extends OwnedPokemon>({
  pokemon,
  onChange,
  flags,
  picked,
}: {
  pokemon: T;
  onChange: (next: T) => void;
  flags: readonly OwnedPokemonFlag[];
  /** The Pokémon, when `pokemon` doesn't carry it: Female is only offered when it has a female
   * picture (or is already on, so it can be turned off). */
  picked?: { femaleImageUrl?: string | null } | null;
}) {
  const toggle = (f: OwnedPokemonFlag) => onChange(setFlag(pokemon, f, !pokemon[f]) as T);
  const data = picked ?? (pokemon as Partial<OwnedPokemonView>).pokemon;
  const shown = flags.filter((f) =>
    f === "female"
      ? pokemon.female || !!data?.femaleImageUrl
      : f !== "background" || (pokemon.background && !pokemon.locationCard),
  );
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Tags">
      {shown.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={pokemon[f]}
          onClick={() => toggle(f)}
          className={
            "rounded-full border px-2 py-0.5 text-xs font-medium transition-colors " +
            (pokemon[f] ? togglePill.on : togglePill.offMuted)
          }
        >
          {FLAG_LABELS[f]}
        </button>
      ))}
    </div>
  );
}

/** Picture and name of an owned Pokémon (without its tags, which show beside it). */
export function OwnedPokemonLabel({
  pokemon,
  types = true,
}: {
  pokemon: OwnedPokemonView;
  /** Type icons beside the name, under it ("below"), or off where the types show another way. */
  types?: boolean | "below";
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {pokemon.pokemon ? (
        <PokemonAvatar pokemon={pokemon.pokemon} size={40} owned={pokemon} />
      ) : (
        <span aria-hidden className="bg-highlight size-10 shrink-0 rounded-full" />
      )}
      {types === "below" ? (
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{baseName(pokemon)}</span>
          <TypeIcons pokemon={pokemon} />
        </span>
      ) : (
        <>
          <span className="truncate text-sm font-medium">{baseName(pokemon)}</span>
          {types && <TypeIcons pokemon={pokemon} />}
        </>
      )}
    </span>
  );
}

/** A Pokémon's type icons, small, to sit beside its name. */
export function TypeIcons({ pokemon, size = 16 }: { pokemon: OwnedPokemonView; size?: number }) {
  const types = pokemon.pokemon?.types ?? [];
  if (types.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      {types.map((t) => (
        <TypeBadge key={t} type={t} size={size} />
      ))}
    </span>
  );
}
