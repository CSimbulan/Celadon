// Battle parties: for each account and each of the 18 types, up to six attackers of that type and
// the owner's own rating of the party. The rating is picked by hand for now (a battle-sim API may
// work it out later).

import { z } from "zod";
import { ownedPokemonSchema } from "./owned-pokemon";

export const PARTY_MAX = 6;

export const BATTLE_RATINGS = ["NEEDS_WORK", "OK", "STRONG"] as const;
export type BattleRating = (typeof BATTLE_RATINGS)[number];

/** Heatmap colors. Each text color keeps 4.5:1 on its background (tested). */
export const RATING_INFO: Record<
  BattleRating,
  { label: string; background: string; text: string }
> = {
  NEEDS_WORK: { label: "Needs Work", background: "#f2b8b5", text: "#4a1010" },
  OK: { label: "OK", background: "#d4af37", text: "#2a1f00" },
  STRONG: { label: "Strong", background: "#2c6e5a", text: "#ffffff" },
};

/** A party that still needs attention: rated Needs Work, or not rated yet. */
export const needsWork = (rating: BattleRating | null | undefined) =>
  rating == null || rating === "NEEDS_WORK";

export const battlePartySchema = z.object({
  members: z.array(ownedPokemonSchema).max(PARTY_MAX, `A party has at most ${PARTY_MAX} Pokémon`),
  rating: z.enum(BATTLE_RATINGS).nullable(),
});
