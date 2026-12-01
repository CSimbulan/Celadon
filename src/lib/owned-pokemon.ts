// One Pokémon an account owns, as the trackers store it: which Pokémon (species or form id from
// pokemon-go-api) and how it's special. Battle parties use it; later tabs (Trade Fodder, the
// per-account page) reuse the same object, its GraphQL type and its Mongoose sub-schema.

import { z } from "zod";

/** The tags a Pokémon can have, in the order they're shown. */
export const OWNED_POKEMON_FLAGS = ["shadow", "purified", "mega", "dynamax", "gigantamax"] as const;
export type OwnedPokemonFlag = (typeof OWNED_POKEMON_FLAGS)[number];

export const FLAG_LABELS: Record<OwnedPokemonFlag, string> = {
  shadow: "Shadow",
  purified: "Purified",
  mega: "Mega",
  dynamax: "Dynamax",
  gigantamax: "Gigantamax",
};

export type OwnedPokemon = { pokemonId: string } & Record<OwnedPokemonFlag, boolean>;

/**
 * Tags that can't go together: a Pokémon is shadow or purified, never both; Dynamax and
 * Gigantamax are two kinds of Max; shadow Pokémon can't Mega Evolve; and a Mega isn't also a Max.
 */
const CONFLICTS: Record<OwnedPokemonFlag, OwnedPokemonFlag[]> = {
  shadow: ["purified", "mega"],
  purified: ["shadow"],
  mega: ["shadow", "dynamax", "gigantamax"],
  dynamax: ["gigantamax", "mega"],
  gigantamax: ["dynamax", "mega"],
};

/** A plain Pokémon with no tags. */
export function ownedPokemon(pokemonId: string): OwnedPokemon {
  return {
    pokemonId,
    ...(Object.fromEntries(OWNED_POKEMON_FLAGS.map((f) => [f, false])) as Record<
      OwnedPokemonFlag,
      boolean
    >),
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

export const ownedPokemonSchema = z
  .object({
    pokemonId: z
      .string()
      .trim()
      .regex(/^[A-Z0-9_]{1,80}$/, "Pick a Pokémon from the list"),
    ...(Object.fromEntries(
      OWNED_POKEMON_FLAGS.map((f) => [f, z.boolean().default(false)]),
    ) as Record<OwnedPokemonFlag, z.ZodDefault<z.ZodBoolean>>),
  })
  .refine(
    (p) => OWNED_POKEMON_FLAGS.every((f) => !p[f] || CONFLICTS[f].every((other) => !p[other])),
    { message: "Those tags can't go together" },
  );
