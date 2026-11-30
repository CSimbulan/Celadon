// A small built-in Pokémon list for local development, tests and CI, used when no
// POKEMON_API_KEY is set (never in production, where the key is required). Enough species,
// forms, legendaries and every Unown letter to exercise the pickers and trackers.

import { formLabel, speciesName, type PokemonClass, type PokemonEntry } from "../../lib/pokemon";
import type { PokemonType } from "../../lib/pokemon-types";

type Row = [species: string, dex: number, types: PokemonType[], pokemonClass?: PokemonClass];

const SPECIES: Row[] = [
  ["BULBASAUR", 1, ["GRASS", "POISON"]],
  ["CHARMANDER", 4, ["FIRE"]],
  ["CHARIZARD", 6, ["FIRE", "FLYING"]],
  ["SQUIRTLE", 7, ["WATER"]],
  ["PIKACHU", 25, ["ELECTRIC"]],
  ["RAICHU", 26, ["ELECTRIC"]],
  ["MR_MIME", 122, ["PSYCHIC", "FAIRY"]],
  ["LAPRAS", 131, ["WATER", "ICE"]],
  ["EEVEE", 133, ["NORMAL"]],
  ["SNORLAX", 143, ["NORMAL"]],
  ["DRAGONITE", 149, ["DRAGON", "FLYING"]],
  ["MEWTWO", 150, ["PSYCHIC"], "LEGENDARY"],
  ["MEW", 151, ["PSYCHIC"], "MYTHIC"],
  ["UNOWN", 201, ["PSYCHIC"]],
  ["TYRANITAR", 248, ["ROCK", "DARK"]],
  ["HO_OH", 250, ["FIRE", "FLYING"], "LEGENDARY"],
  ["GARDEVOIR", 282, ["PSYCHIC", "FAIRY"]],
  ["METAGROSS", 376, ["STEEL", "PSYCHIC"]],
  ["GROUDON", 383, ["GROUND"], "LEGENDARY"],
  ["LUCARIO", 448, ["FIGHTING", "STEEL"]],
  ["MAMOSWINE", 473, ["GROUND", "ICE"]],
  ["GIRATINA", 487, ["GHOST", "DRAGON"], "LEGENDARY"],
  ["EXCADRILL", 530, ["GROUND", "STEEL"]],
  ["CHANDELURE", 609, ["GHOST", "FIRE"]],
  ["FLABEBE", 669, ["FAIRY"]],
  ["NIHILEGO", 793, ["ROCK", "POISON"], "ULTRA_BEAST"],
  ["SIRFETCHD", 865, ["FIGHTING"]],
];

/** Extra forms: [form, species, types (when they differ), costume]. */
const FORMS: [form: string, species: string, types?: PokemonType[], costume?: boolean][] = [
  ["RAICHU_ALOLA", "RAICHU", ["ELECTRIC", "PSYCHIC"]],
  ["PIKACHU_FALL_2019", "PIKACHU", undefined, true],
  ["GIRATINA_ORIGIN", "GIRATINA"],
  ...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "EXCLAMATION_POINT", "QUESTION_MARK"].map(
    (letter) => [`UNOWN_${letter}`, "UNOWN"] as [string, string],
  ),
];

export const SAMPLE_POKEMON: PokemonEntry[] = (() => {
  const entries: PokemonEntry[] = [];
  for (const [species, dex, types, pokemonClass = null] of SPECIES) {
    const base: PokemonEntry = {
      id: species,
      dex,
      species,
      name: speciesName(species),
      form: null,
      types,
      pokemonClass,
      costume: false,
      icon: `pm${dex}.icon.png`,
      shinyIcon: `pm${dex}.s.icon.png`,
    };
    entries.push(base);
    for (const [form, formSpecies, formTypes, costume = false] of FORMS) {
      if (formSpecies !== species) continue;
      entries.push({
        ...base,
        id: form,
        form: formLabel(species, form),
        types: formTypes ?? types,
        costume,
        icon: null,
        shinyIcon: null,
      });
    }
  }
  return entries;
})();
