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

/** Base stats [attack, defense, stamina] and moves [fast, charged, elite or special] from the game data. */
const DETAILS: Record<string, [[number, number, number], string[], string[], string[]]> = {
  BULBASAUR: [
    [118, 111, 128],
    ["VINE_WHIP_FAST", "TACKLE_FAST"],
    ["SLUDGE_BOMB", "SEED_BOMB", "POWER_WHIP", "FRUSTRATION", "RETURN"],
    ["FRUSTRATION", "RETURN"],
  ],
  CHARMANDER: [
    [116, 93, 118],
    ["EMBER_FAST", "SCRATCH_FAST"],
    ["FLAME_CHARGE", "FLAME_BURST", "FLAMETHROWER", "FRUSTRATION", "RETURN"],
    ["FRUSTRATION", "RETURN"],
  ],
  CHARIZARD: [
    [223, 173, 186],
    ["FIRE_SPIN_FAST", "AIR_SLASH_FAST", "EMBER_FAST", "WING_ATTACK_FAST", "DRAGON_BREATH_FAST"],
    [
      "FIRE_BLAST",
      "DRAGON_CLAW",
      "OVERHEAT",
      "AIR_CUTTER",
      "BLAST_BURN",
      "FLAMETHROWER",
      "FRUSTRATION",
      "RETURN",
    ],
    [
      "EMBER_FAST",
      "WING_ATTACK_FAST",
      "DRAGON_BREATH_FAST",
      "BLAST_BURN",
      "FLAMETHROWER",
      "FRUSTRATION",
      "RETURN",
    ],
  ],
  SQUIRTLE: [
    [94, 121, 127],
    ["BUBBLE_FAST", "TACKLE_FAST"],
    ["AQUA_JET", "AQUA_TAIL", "WATER_PULSE", "FRUSTRATION", "RETURN"],
    ["FRUSTRATION", "RETURN"],
  ],
  PIKACHU: [
    [112, 96, 111],
    ["THUNDER_SHOCK_FAST", "QUICK_ATTACK_FAST", "PRESENT_FAST"],
    ["DISCHARGE", "THUNDERBOLT", "WILD_CHARGE", "SURF", "THUNDER"],
    ["PRESENT_FAST", "SURF", "THUNDER"],
  ],
  RAICHU: [
    [193, 151, 155],
    ["VOLT_SWITCH_FAST", "SPARK_FAST", "CHARM_FAST", "THUNDER_SHOCK_FAST"],
    ["BRICK_BREAK", "THUNDER_PUNCH", "WILD_CHARGE", "SKULL_BASH", "TRAILBLAZE", "SURF", "THUNDER"],
    ["THUNDER"],
  ],
  MR_MIME: [
    [192, 205, 120],
    ["CONFUSION_FAST", "ZEN_HEADBUTT_FAST", "MAGICAL_LEAF_FAST", "PSYWAVE_FAST"],
    ["PSYBEAM", "PSYCHIC", "SHADOW_BALL", "FRUSTRATION", "RETURN"],
    ["FRUSTRATION", "RETURN"],
  ],
  LAPRAS: [
    [165, 174, 277],
    ["FROST_BREATH_FAST", "WATER_GUN_FAST", "PSYWAVE_FAST", "ICE_SHARD_FAST"],
    [
      "HYDRO_PUMP",
      "SURF",
      "BLIZZARD",
      "SKULL_BASH",
      "SPARKLING_ARIA",
      "DRAGON_PULSE",
      "ICE_BEAM",
      "FRUSTRATION",
      "RETURN",
    ],
    ["ICE_SHARD_FAST", "DRAGON_PULSE", "ICE_BEAM", "FRUSTRATION", "RETURN"],
  ],
  EEVEE: [
    [104, 114, 146],
    ["QUICK_ATTACK_FAST", "TACKLE_FAST"],
    ["DIG", "SWIFT", "LAST_RESORT", "BODY_SLAM"],
    ["LAST_RESORT", "BODY_SLAM"],
  ],
  SNORLAX: [
    [190, 169, 330],
    ["ZEN_HEADBUTT_FAST", "LICK_FAST", "YAWN_FAST"],
    [
      "HEAVY_SLAM",
      "HYPER_BEAM",
      "EARTHQUAKE",
      "OUTRAGE",
      "SKULL_BASH",
      "BODY_SLAM",
      "SUPER_POWER",
      "FRUSTRATION",
      "RETURN",
    ],
    ["YAWN_FAST", "FRUSTRATION", "RETURN"],
  ],
  DRAGONITE: [
    [263, 198, 209],
    ["DRAGON_TAIL_FAST", "STEEL_WING_FAST", "DRAGON_BREATH_FAST"],
    [
      "HURRICANE",
      "HYPER_BEAM",
      "OUTRAGE",
      "DRAGON_CLAW",
      "SUPER_POWER",
      "THUNDER_PUNCH",
      "DRACO_METEOR",
      "DRAGON_PULSE",
      "FRUSTRATION",
      "RETURN",
    ],
    ["DRACO_METEOR", "DRAGON_PULSE", "FRUSTRATION", "RETURN"],
  ],
  MEWTWO: [
    [300, 182, 214],
    ["PSYCHO_CUT_FAST", "CONFUSION_FAST", "COUNTER_FAST"],
    [
      "PSYCHIC",
      "THUNDERBOLT",
      "ICE_BEAM",
      "FOCUS_BLAST",
      "FLAMETHROWER",
      "PSYSTRIKE",
      "SHADOW_BALL",
      "HYPER_BEAM",
      "FRUSTRATION",
      "RETURN",
    ],
    ["COUNTER_FAST", "PSYSTRIKE", "SHADOW_BALL", "HYPER_BEAM", "FRUSTRATION", "RETURN"],
  ],
  MEW: [
    [210, 210, 225],
    [
      "POUND_FAST",
      "STEEL_WING_FAST",
      "CHARGE_BEAM_FAST",
      "SHADOW_CLAW_FAST",
      "VOLT_SWITCH_FAST",
      "STRUGGLE_BUG_FAST",
      "FROST_BREATH_FAST",
      "DRAGON_TAIL_FAST",
      "INFESTATION_FAST",
      "POISON_JAB_FAST",
      "ROCK_SMASH_FAST",
      "SNARL_FAST",
      "CUT_FAST",
      "WATERFALL_FAST",
    ],
    [
      "PSYCHIC",
      "ANCIENT_POWER",
      "DRAGON_CLAW",
      "PSYSHOCK",
      "ICE_BEAM",
      "BLIZZARD",
      "HYPER_BEAM",
      "SOLAR_BEAM",
      "THUNDERBOLT",
      "THUNDER",
      "FLAME_CHARGE",
      "LOW_SWEEP",
      "OVERHEAT",
      "FOCUS_BLAST",
      "ENERGY_BALL",
      "STONE_EDGE",
      "GYRO_BALL",
      "BULLDOZE",
      "ROCK_SLIDE",
      "GRASS_KNOT",
      "FLASH_CANNON",
      "WILD_CHARGE",
      "DARK_PULSE",
      "DAZZLING_GLEAM",
      "SURF",
    ],
    [],
  ],
  UNOWN: [[136, 91, 134], ["HIDDEN_POWER_FAST"], ["STRUGGLE"], []],
  TYRANITAR: [
    [251, 207, 225],
    ["BITE_FAST", "IRON_TAIL_FAST", "DRAGON_BREATH_FAST", "SMACK_DOWN_FAST"],
    ["FIRE_BLAST", "CRUNCH", "STONE_EDGE", "BRUTAL_SWING", "FRUSTRATION", "RETURN"],
    ["SMACK_DOWN_FAST", "FRUSTRATION", "RETURN"],
  ],
  HO_OH: [
    [239, 244, 214],
    ["EXTRASENSORY_FAST", "STEEL_WING_FAST", "HIDDEN_POWER_FAST", "INCINERATE_FAST"],
    [
      "BRAVE_BIRD",
      "FIRE_BLAST",
      "SOLAR_BEAM",
      "EARTHQUAKE",
      "SACRED_FIRE",
      "FRUSTRATION",
      "RETURN",
    ],
    ["EARTHQUAKE", "SACRED_FIRE", "FRUSTRATION", "RETURN"],
  ],
  GARDEVOIR: [
    [237, 195, 169],
    ["CONFUSION_FAST", "CHARGE_BEAM_FAST", "CHARM_FAST", "MAGICAL_LEAF_FAST"],
    [
      "PSYCHIC",
      "DAZZLING_GLEAM",
      "SHADOW_BALL",
      "TRIPLE_AXEL",
      "SYNCHRONOISE",
      "FRUSTRATION",
      "RETURN",
    ],
    ["SYNCHRONOISE", "FRUSTRATION", "RETURN"],
  ],
  METAGROSS: [
    [257, 228, 190],
    ["BULLET_PUNCH_FAST", "ZEN_HEADBUTT_FAST", "FURY_CUTTER_FAST", "SHADOW_CLAW_FAST"],
    ["PSYCHIC", "FLASH_CANNON", "EARTHQUAKE", "METEOR_MASH", "FRUSTRATION", "RETURN"],
    ["SHADOW_CLAW_FAST", "METEOR_MASH", "FRUSTRATION", "RETURN"],
  ],
  GROUDON: [
    [270, 228, 205],
    ["MUD_SHOT_FAST", "DRAGON_TAIL_FAST"],
    [
      "EARTHQUAKE",
      "FIRE_BLAST",
      "SOLAR_BEAM",
      "FIRE_PUNCH",
      "PRECIPICE_BLADES",
      "FRUSTRATION",
      "RETURN",
    ],
    ["FIRE_PUNCH", "PRECIPICE_BLADES", "FRUSTRATION", "RETURN"],
  ],
  LUCARIO: [
    [236, 144, 172],
    ["COUNTER_FAST", "BULLET_PUNCH_FAST", "FORCE_PALM_FAST"],
    [
      "FLASH_CANNON",
      "SHADOW_BALL",
      "CLOSE_COMBAT",
      "POWER_UP_PUNCH",
      "AURA_SPHERE",
      "BLAZE_KICK",
      "THUNDER_PUNCH",
      "METEOR_MASH",
    ],
    ["FORCE_PALM_FAST"],
  ],
  MAMOSWINE: [
    [247, 146, 242],
    ["MUD_SLAP_FAST", "POWDER_SNOW_FAST"],
    [
      "AVALANCHE",
      "BULLDOZE",
      "STONE_EDGE",
      "HIGH_HORSEPOWER",
      "ICICLE_SPEAR",
      "ANCIENT_POWER",
      "FRUSTRATION",
      "RETURN",
    ],
    ["ANCIENT_POWER", "FRUSTRATION", "RETURN"],
  ],
  GIRATINA: [
    [187, 225, 284],
    ["DRAGON_BREATH_FAST", "SHADOW_CLAW_FAST"],
    ["DRAGON_CLAW", "ANCIENT_POWER", "SHADOW_SNEAK", "SHADOW_FORCE", "FRUSTRATION", "RETURN"],
    ["SHADOW_FORCE", "FRUSTRATION", "RETURN"],
  ],
  EXCADRILL: [
    [255, 129, 242],
    ["METAL_CLAW_FAST", "MUD_SLAP_FAST", "MUD_SHOT_FAST"],
    [
      "ROCK_SLIDE",
      "EARTHQUAKE",
      "DRILL_RUN",
      "IRON_HEAD",
      "SCORCHING_SANDS",
      "FRUSTRATION",
      "RETURN",
    ],
    ["FRUSTRATION", "RETURN"],
  ],
  CHANDELURE: [
    [271, 182, 155],
    ["HEX_FAST", "FIRE_SPIN_FAST", "INCINERATE_FAST"],
    [
      "ENERGY_BALL",
      "SHADOW_BALL",
      "OVERHEAT",
      "FLAME_CHARGE",
      "POLTERGEIST",
      "FRUSTRATION",
      "RETURN",
    ],
    ["POLTERGEIST", "FRUSTRATION", "RETURN"],
  ],
  FLABEBE: [
    [108, 120, 127],
    ["VINE_WHIP_FAST", "TACKLE_FAST"],
    ["DAZZLING_GLEAM", "PETAL_BLIZZARD", "PSYCHIC"],
    [],
  ],
  NIHILEGO: [
    [249, 210, 240],
    ["ACID_FAST", "POUND_FAST", "POISON_JAB_FAST"],
    ["POWER_GEM", "GUNK_SHOT", "SLUDGE_BOMB", "ROCK_SLIDE"],
    [],
  ],
  SIRFETCHD: [
    [248, 176, 158],
    ["COUNTER_FAST", "FURY_CUTTER_FAST"],
    ["CLOSE_COMBAT", "BRAVE_BIRD", "LEAF_BLADE", "NIGHT_SLASH", "FRUSTRATION", "RETURN"],
    ["FRUSTRATION", "RETURN"],
  ],
  RAICHU_ALOLA: [
    [201, 154, 155],
    ["VOLT_SWITCH_FAST", "SPARK_FAST", "THUNDER_SHOCK_FAST"],
    ["PSYCHIC", "THUNDER_PUNCH", "WILD_CHARGE", "GRASS_KNOT", "TRAILBLAZE", "SURF", "PSYSHOCK"],
    [],
  ],
  GIRATINA_ORIGIN: [
    [225, 187, 284],
    ["DRAGON_TAIL_FAST", "SHADOW_CLAW_FAST"],
    ["DRAGON_PULSE", "OMINOUS_WIND", "SHADOW_BALL", "SHADOW_FORCE", "FRUSTRATION", "RETURN"],
    ["SHADOW_FORCE", "FRUSTRATION", "RETURN"],
  ],
};

function detailsOf(id: string, fallback: string) {
  const [[attack, defense, stamina], fastMoves, chargedMoves, eliteMoves] =
    DETAILS[id] ?? DETAILS[fallback]!;
  return { stats: { attack, defense, stamina }, fastMoves, chargedMoves, eliteMoves };
}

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
      ...detailsOf(species, species),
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
        ...detailsOf(form, species),
      });
    }
  }
  return entries;
})();
