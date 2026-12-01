// Combat Power, worked out the way the game does: from a Pokémon's base stats, its IVs and its
// level. The multipliers for whole levels 1-51 are from the game data (PLAYER_LEVEL_SETTINGS);
// half levels sit between them.

import type { PokemonStats } from "./pokemon";

const CP_MULTIPLIERS = [
  0.094, 0.16639787, 0.21573247, 0.25572005, 0.29024988, 0.3210876, 0.34921268, 0.3752356,
  0.39956728, 0.4225, 0.44310755, 0.4627984, 0.48168495, 0.49985844, 0.51739395, 0.5343543,
  0.5507927, 0.5667545, 0.5822789, 0.5974, 0.6121573, 0.6265671, 0.64065295, 0.65443563, 0.667934,
  0.6811649, 0.69414365, 0.7068842, 0.7193991, 0.7317, 0.7377695, 0.74378943, 0.74976104, 0.7556855,
  0.76156384, 0.76739717, 0.7731865, 0.77893275, 0.784637, 0.7903, 0.7953, 0.8003, 0.8053, 0.8103,
  0.8153, 0.8203, 0.8253, 0.8303, 0.8353, 0.8403, 0.8453,
];

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 51;

/** Whether a level is one a Pokémon can be at: 1 to 51 in half steps. */
export const isLevel = (level: number) =>
  level >= LEVEL_MIN && level <= LEVEL_MAX && Number.isInteger(level * 2);

/** The CP multiplier at a level (half levels are the root mean square of their neighbours). */
export function cpMultiplier(level: number): number {
  if (!isLevel(level)) throw new Error(`Not a level: ${level}`);
  const below = CP_MULTIPLIERS[Math.floor(level) - 1]!;
  if (Number.isInteger(level)) return below;
  const above = CP_MULTIPLIERS[Math.floor(level)]!;
  return Math.sqrt((below * below + above * above) / 2);
}

export type IVs = { attack: number; defense: number; stamina: number };

/** CP at `level` with `ivs` (at least 10, as in the game). */
export function combatPower(stats: PokemonStats, ivs: IVs, level: number): number {
  const m = cpMultiplier(level);
  const cp = Math.floor(
    ((stats.attack + ivs.attack) *
      Math.sqrt(stats.defense + ivs.defense) *
      Math.sqrt(stats.stamina + ivs.stamina) *
      m *
      m) /
      10,
  );
  return Math.max(cp, 10);
}

/** Every level (lowest first) at which `stats` with `ivs` have exactly `cp`; none if it can't be. */
export function levelsForCp(stats: PokemonStats, ivs: IVs, cp: number): number[] {
  const levels: number[] = [];
  for (let level = LEVEL_MIN; level <= LEVEL_MAX; level += 0.5) {
    if (combatPower(stats, ivs, level) === cp) levels.push(level);
  }
  return levels;
}
