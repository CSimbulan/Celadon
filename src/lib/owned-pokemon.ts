// One Pokémon an account owns, as the trackers store it: which Pokémon (species or form id from
// pokemon-go-api) and how it's special. Battle parties and Trade Fodder use it (each page offers
// only the tags that make sense there); later pages reuse the same object, its GraphQL type and
// its Mongoose sub-schema. Legendary, Mythical and Costume aren't tags: they come from the data.

import { z } from "zod";
import { isLevel } from "./cp";
import { currentLocationCard, isLocationCard } from "./location-cards";

/** The tags a Pokémon can have, in the order they're shown. */
export const OWNED_POKEMON_FLAGS = [
  "shiny",
  "female",
  "lucky",
  "shadow",
  "purified",
  "xxs",
  "xxl",
  "mega",
  "dynamax",
  "gigantamax",
  "background",
] as const;
export type OwnedPokemonFlag = (typeof OWNED_POKEMON_FLAGS)[number];

export const FLAG_LABELS: Record<OwnedPokemonFlag, string> = {
  shiny: "Shiny",
  female: "Female",
  lucky: "Lucky",
  shadow: "Shadow",
  purified: "Purified",
  xxs: "XXS",
  xxl: "XXL",
  mega: "Mega",
  dynamax: "Dynamax",
  gigantamax: "Gigantamax",
  background: "Background",
};

/** The game's smallest and largest sizes. A Pokémon is one of them or neither, never both. */
export const SIZE_FLAGS = ["xxs", "xxl"] as const satisfies readonly OwnedPokemonFlag[];

/** The tags Battle Parties offers. */
export const BATTLE_FLAGS = [
  "shadow",
  "purified",
  ...SIZE_FLAGS,
  "mega",
  "dynamax",
  "gigantamax",
] as const satisfies readonly OwnedPokemonFlag[];

/** Battle's tags plus Shiny and Female (which only change the picture): the party editors' toggles. */
export const PARTY_FLAGS = ["shiny", "female", ...BATTLE_FLAGS] as const;

/** The tags Trade Fodder offers: shadow Pokémon can't be traded, and Mega is only in battle. */
export const TRADE_FLAGS = [
  "shiny",
  "female",
  "lucky",
  "purified",
  ...SIZE_FLAGS,
  "dynamax",
  "gigantamax",
  "background",
] as const satisfies readonly OwnedPokemonFlag[];

/**
 * One Pokémon's own numbers and moves, each optional (null when not entered). Moves are the game's
 * ids ("FIRE_SPIN_FAST"), or free text when the Pokémon data has no moves for it.
 */
export type PokemonDetails = {
  level: number | null;
  cp: number | null;
  ivAttack: number | null;
  ivDefense: number | null;
  ivStamina: number | null;
  fastMove: string | null;
  chargedMove: string | null;
  chargedMove2: string | null;
  /** Its special background, by file name (src/lib/location-cards.ts). */
  locationCard: string | null;
};

export const DETAIL_FIELDS = [
  "level",
  "cp",
  "ivAttack",
  "ivDefense",
  "ivStamina",
  "fastMove",
  "chargedMove",
  "chargedMove2",
  "locationCard",
] as const satisfies readonly (keyof PokemonDetails)[];

export const NO_DETAILS: PokemonDetails = {
  level: null,
  cp: null,
  ivAttack: null,
  ivDefense: null,
  ivStamina: null,
  fastMove: null,
  chargedMove: null,
  chargedMove2: null,
  locationCard: null,
};

export const IV_MAX = 15;
export const CP_LIMIT = 10000;
export const MOVE_MAX = 40;

export type OwnedPokemon = {
  pokemonId: string;
  /** A stable id for this particular kept Pokémon (a client-generated UUID), so notes can be
   * attached to it. Null for ones kept before this existed. */
  id: string | null;
} & Record<OwnedPokemonFlag, boolean> &
  PokemonDetails;

/** Whether any detail has been entered. */
export const hasDetails = (p: Partial<PokemonDetails>) => DETAIL_FIELDS.some((f) => p[f] != null);

/**
 * Tags that can't go together: a Pokémon is shadow or purified, never both; Dynamax and
 * Gigantamax are two kinds of Max; shadow Pokémon can't Mega Evolve or be traded (so never
 * lucky); a Mega isn't also a Max; and a Pokémon is XXS or XXL, never both.
 */
const CONFLICTS: Record<OwnedPokemonFlag, OwnedPokemonFlag[]> = {
  shiny: [],
  female: [],
  lucky: ["shadow"],
  background: [],
  shadow: ["purified", "mega", "lucky"],
  purified: ["shadow"],
  xxs: ["xxl"],
  xxl: ["xxs"],
  mega: ["shadow", "dynamax", "gigantamax"],
  dynamax: ["gigantamax", "mega"],
  gigantamax: ["dynamax", "mega"],
};

/** A plain Pokémon with no tags. */
export function ownedPokemon(pokemonId: string): OwnedPokemon {
  return {
    pokemonId,
    id: null,
    ...(Object.fromEntries(OWNED_POKEMON_FLAGS.map((f) => [f, false])) as Record<
      OwnedPokemonFlag,
      boolean
    >),
    ...NO_DETAILS,
  };
}

/** Turn one tag on or off, turning off any tag it can't go with. */
export function setFlag(p: OwnedPokemon, flag: OwnedPokemonFlag, on: boolean): OwnedPokemon {
  const next = { ...p, [flag]: on };
  if (on) for (const other of CONFLICTS[flag]) next[other] = false;
  return next;
}

/** The tags that are on, in display order. */
export const flagsOf = (p: OwnedPokemon) => OWNED_POKEMON_FLAGS.filter((f) => p[f]);

/**
 * Whether it has the Background tag: picking a background gives it. Ones tagged by hand, before
 * the tag followed the pick, have it without one.
 */
export const hasBackground = (p: { background?: boolean | null; locationCard?: string | null }) =>
  !!p.background || !!p.locationCard;

/** The same Pokémon with this background (or none), and the Background tag to match. */
export const setBackground = <T extends OwnedPokemon>(p: T, locationCard: string | null): T => ({
  ...p,
  locationCard,
  background: !!locationCard,
});

/** Its size tag, or null when it's neither XXS nor XXL. */
export const sizeOf = (p: Pick<OwnedPokemon, (typeof SIZE_FLAGS)[number]>) =>
  SIZE_FLAGS.find((f) => p[f]) ?? null;

/**
 * The same Pokémon with the same tags (and the same details, when it has any) gives the same key:
 * "CHARIZARD|shiny,lucky", or "CHARIZARD|shiny|40,15,15,15,…" for one with details.
 */
export function ownedKey(p: OwnedPokemon): string {
  const key = `${p.pokemonId}|${flagsOf(p).join(",")}`;
  return hasDetails(p) ? `${key}|${DETAIL_FIELDS.map((f) => p[f] ?? "").join(",")}` : key;
}

const iv = z
  .number({ error: "IVs go from 0 to 15" })
  .int("IVs are whole numbers")
  .min(0, "IVs go from 0 to 15")
  .max(IV_MAX, "IVs go from 0 to 15")
  .nullable()
  .default(null);

const move = z
  .string()
  .trim()
  .max(MOVE_MAX, `Use at most ${MOVE_MAX} characters for a move`)
  .nullable()
  .default(null)
  .transform((m) => m || null);

/** The details' rules, shared by the forms and the server. */
export const detailsShape = {
  level: z
    .number({ error: "Levels go from 1 to 51 in half steps" })
    .refine(isLevel, "Levels go from 1 to 51 in half steps")
    .nullable()
    .default(null),
  cp: z
    .number({ error: "CP is a whole number" })
    .int("CP is a whole number")
    .min(10, "CP starts at 10")
    .max(CP_LIMIT, "That CP is too high")
    .nullable()
    .default(null),
  ivAttack: iv,
  ivDefense: iv,
  ivStamina: iv,
  fastMove: move,
  chargedMove: move,
  chargedMove2: move,
  locationCard: z
    .string()
    // A replaced background is saved as its new version.
    .overwrite(currentLocationCard)
    .refine(isLocationCard, "Pick a background from the list")
    .nullable()
    .default(null),
};

export const ownedPokemonSchema = z
  .object({
    pokemonId: z
      .string()
      .trim()
      .regex(/^[A-Z0-9_]{1,80}$/, "Pick a Pokémon from the list"),
    id: z.string().trim().min(1).max(100).nullable().default(null),
    ...(Object.fromEntries(
      OWNED_POKEMON_FLAGS.map((f) => [f, z.boolean().default(false)]),
    ) as Record<OwnedPokemonFlag, z.ZodDefault<z.ZodBoolean>>),
    ...detailsShape,
  })
  .refine(
    (p) => OWNED_POKEMON_FLAGS.every((f) => !p[f] || CONFLICTS[f].every((other) => !p[other])),
    { message: "Those tags can't go together" },
  )
  .overwrite((p) => ({ ...p, background: hasBackground(p) }));
