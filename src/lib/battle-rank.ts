// How good a battle Pokémon's level and IVs are, as a color rank: gold, purple, blue, orange
// (percent only), then plain. The colors are the `rank-*` tokens in globals.css.

import { IV_MAX } from "./owned-pokemon";

export type Rank = "gold" | "purple" | "blue" | "orange" | "plain";

/** 50+ gold, 40.5–49.5 purple, 40 blue, anything lower plain. */
export function levelRank(level: number | null): Rank {
  if (level == null) return "plain";
  if (level >= 50) return "gold";
  if (level > 40) return "purple";
  if (level === 40) return "blue";
  return "plain";
}

/** The IVs' total out of 45 as a whole percent (15/13/15 → 96), or null unless all three are in. */
export function ivPercent(
  attack: number | null,
  defense: number | null,
  stamina: number | null,
): number | null {
  if (attack == null || defense == null || stamina == null) return null;
  return Math.round(((attack + defense + stamina) / (IV_MAX * 3)) * 100);
}

/** 100 gold, 98 purple, 93–96 blue, 91 orange, anything lower plain. */
export function percentRank(percent: number | null): Rank {
  if (percent == null) return "plain";
  if (percent >= 100) return "gold";
  if (percent >= 97) return "purple";
  if (percent >= 93) return "blue";
  if (percent >= 91) return "orange";
  return "plain";
}

/** 15 gold, 14 purple, 13 blue, anything lower plain. */
export function ivRank(iv: number | null): Rank {
  if (iv === 15) return "gold";
  if (iv === 14) return "purple";
  if (iv === 13) return "blue";
  return "plain";
}
