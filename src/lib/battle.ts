// Battle parties: for each account and each of the 18 types, up to six attackers of that type and
// the owner's own rating of the party. The rating is picked by hand for now (a battle-sim API may
// work it out later).

import { z } from "zod";
import { ownedPokemonSchema } from "./owned-pokemon";

export const PARTY_MAX = 6;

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
