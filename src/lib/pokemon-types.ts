// The 18 Pokémon types, in the usual order, with badge colors. Each badge's text color is
// whichever of white or near-black reads better on it; both are tested to keep 4.5:1.

import { contrastRatio } from "./contrast";

export const POKEMON_TYPES = [
  "NORMAL",
  "FIRE",
  "WATER",
  "GRASS",
  "ELECTRIC",
  "ICE",
  "FIGHTING",
  "POISON",
  "GROUND",
  "FLYING",
  "PSYCHIC",
  "BUG",
  "ROCK",
  "GHOST",
  "DRAGON",
  "DARK",
  "STEEL",
  "FAIRY",
] as const;
export type PokemonType = (typeof POKEMON_TYPES)[number];

const COLORS: Record<PokemonType, string> = {
  NORMAL: "#9fa19f",
  // A little darker than the usual #e62829, which can't reach 4.5:1 with either text color.
  FIRE: "#dc2626",
  WATER: "#2980ef",
  GRASS: "#3fa129",
  ELECTRIC: "#fac000",
  ICE: "#3dcef3",
  FIGHTING: "#ff8000",
  POISON: "#9141cb",
  GROUND: "#915121",
  FLYING: "#81b9ef",
  PSYCHIC: "#ef4179",
  BUG: "#91a119",
  ROCK: "#afa981",
  GHOST: "#704170",
  DRAGON: "#5060e1",
  DARK: "#624d4e",
  STEEL: "#60a1b8",
  FAIRY: "#ef70ef",
};

const LIGHT_TEXT = "#ffffff";
const DARK_TEXT = "#111827";

export const TYPE_INFO: Record<PokemonType, { label: string; background: string; text: string }> =
  Object.fromEntries(
    POKEMON_TYPES.map((type) => {
      const background = COLORS[type];
      const text =
        contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
          ? LIGHT_TEXT
          : DARK_TEXT;
      return [type, { label: type[0] + type.slice(1).toLowerCase(), background, text }];
    }),
  ) as Record<PokemonType, { label: string; background: string; text: string }>;

/** "POKEMON_TYPE_GRASS" (as the game data writes it) → "GRASS", or null if it isn't a type. */
export function parseGameType(value: unknown): PokemonType | null {
  if (typeof value !== "string") return null;
  const type = value.replace(/^POKEMON_TYPE_/, "");
  return (POKEMON_TYPES as readonly string[]).includes(type) ? (type as PokemonType) : null;
}

/** A type as it appears in a URL: "FIRE" → "fire". */
export const typeSlug = (type: PokemonType) => type.toLowerCase();

/** "fire" (any case) → "FIRE", or null if it isn't a type. */
export function typeFromSlug(slug: string): PokemonType | null {
  const type = slug.toUpperCase();
  return (POKEMON_TYPES as readonly string[]).includes(type) ? (type as PokemonType) : null;
}
