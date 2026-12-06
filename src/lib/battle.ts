// Battle parties: for each account and each of the 18 types, up to six attackers of that type and
// the owner's own rating of the party. The rating is picked by hand for now (a battle-sim API may
// work it out later).

import { z } from "zod";
import { ownedPokemonSchema } from "./owned-pokemon";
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

export const battlePartySchema = z.object({
  members: z.array(ownedPokemonSchema).max(PARTY_MAX, `A party has at most ${PARTY_MAX} Pokémon`),
  rating: z.enum(BATTLE_RATINGS).nullable(),
});
