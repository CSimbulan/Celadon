// Battle parties: for each account and each of the 18 types, up to six attackers of that type and
// the owner's own rating of the party. The rating is picked by hand for now (a battle-sim API may
// work it out later).

import { z } from "zod";
import { ownedKey, ownedPokemonSchema, type OwnedPokemon } from "./owned-pokemon";
import { POKEMON_TYPES, TYPE_INFO, type PokemonType } from "./pokemon-types";

export const PARTY_MAX = 6;

/**
 * What a party is for: one of the 18 types, or GENERIC (good all-round attackers, any type).
 * Normal is listed last of the types, just before Generic (the owner's choice).
 */
export const PARTY_TYPES = [
  ...POKEMON_TYPES.filter((t): t is Exclude<PokemonType, "NORMAL"> => t !== "NORMAL"),
  "NORMAL",
  "GENERIC",
] as const;
export type PartyType = (typeof PARTY_TYPES)[number];

export const partyTypeLabel = (type: PartyType) =>
  type === "GENERIC" ? "Generic" : TYPE_INFO[type].label;

/** A party type as it appears in a URL: "FIRE" → "fire", "GENERIC" → "generic". */
export const partyTypeSlug = (type: PartyType) => type.toLowerCase();

/** "fire" or "generic" (any case) → the party type, or null if it isn't one. */
export function partyTypeFromSlug(slug: string): PartyType | null {
  const type = slug.toUpperCase();
  return (PARTY_TYPES as readonly string[]).includes(type) ? (type as PartyType) : null;
}

/** The Pokémon type a party's search offers by default; none (every type) for Generic. */
export const pickerType = (type: PartyType): PokemonType | undefined =>
  type === "GENERIC" ? undefined : type;

/** Party ranks, best first, shown as letters in the rank colors (RatingLetter). */
export const BATTLE_RATINGS = ["S", "A", "B", "C", "D"] as const;
export type BattleRating = (typeof BATTLE_RATINGS)[number];

/** A saved rating, or null for none or one from before the ranks (Strong, OK, Needs Work). */
export const ratingOf = (value: unknown): BattleRating | null =>
  (BATTLE_RATINGS as readonly unknown[]).includes(value) ? (value as BattleRating) : null;

/** A party that still needs attention: rated C or D, or not rated yet. */
export const needsWork = (rating: BattleRating | null | undefined) =>
  rating == null || rating === "C" || rating === "D";

/**
 * The parties an account's `type` party can import from: its other parties that have Pokémon, in
 * `PARTY_TYPES` order.
 */
export function importSources<P extends { type: PartyType; members: unknown[] }>(
  parties: readonly P[],
  type: PartyType,
): P[] {
  return PARTY_TYPES.flatMap((t) =>
    t === type ? [] : parties.filter((p) => p.type === t && p.members.length > 0),
  );
}

/**
 * Another party's Pokémon, offered for import into `current`, in order. Each says whether the same
 * Pokémon (species, tags and details: `ownedKey`) is already in `current`, and which start
 * ticked: the ones not already there, as many as there's room for.
 */
export function importChoices<T extends OwnedPokemon>(
  current: readonly OwnedPokemon[],
  source: readonly T[],
): { pokemon: T; already: boolean; ticked: boolean }[] {
  const here = new Set(current.map(ownedKey));
  let room = PARTY_MAX - current.length;
  return source.map((pokemon) => {
    const already = here.has(ownedKey(pokemon));
    const ticked = !already && room > 0;
    if (ticked) room--;
    return { pokemon, already, ticked };
  });
}

/**
 * A copy of `p` for another party: the same Pokémon, tags and details under its own new `id`, so
 * notes on the original stay with the original.
 */
export const copyForParty = <T extends OwnedPokemon>(p: T, id: string): T => ({ ...p, id });

export const battlePartySchema = z.object({
  members: z.array(ownedPokemonSchema).max(PARTY_MAX, `A party has at most ${PARTY_MAX} Pokémon`),
  rating: z.enum(BATTLE_RATINGS).nullable(),
});
