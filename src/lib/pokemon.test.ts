import { describe, expect, it } from "vitest";
import { SAMPLE_POKEMON } from "../server/pokemon/sample";
import { contrastRatio } from "./contrast";
import {
  costumeChoices,
  displayName,
  editDistance,
  formLabel,
  searchPokemon,
  speciesName,
  type PokemonEntry,
} from "./pokemon";
import { parseGameType, POKEMON_TYPES, TYPE_INFO, typeFromSlug, typeSlug } from "./pokemon-types";

describe("names", () => {
  it("spell species the way the games do", () => {
    expect(speciesName("BULBASAUR")).toBe("Bulbasaur");
    expect(speciesName("TAPU_KOKO")).toBe("Tapu Koko");
    expect(speciesName("MR_MIME")).toBe("Mr. Mime");
    expect(speciesName("HO_OH")).toBe("Ho-Oh");
    expect(speciesName("NIDORAN_FEMALE")).toBe("Nidoran♀");
    expect(speciesName("FARFETCHD")).toBe("Farfetch’d");
    expect(speciesName("FLABEBE")).toBe("Flabébé");
  });

  it("label forms without the species", () => {
    expect(formLabel("RATTATA", "RATTATA_ALOLA")).toBe("Alola");
    expect(formLabel("PIKACHU", "PIKACHU_FALL_2019")).toBe("Fall 2019");
    expect(formLabel("UNOWN", "UNOWN_A")).toBe("A");
    expect(formLabel("UNOWN", "UNOWN_QUESTION_MARK")).toBe("?");
    expect(formLabel("UNOWN", "UNOWN_EXCLAMATION_POINT")).toBe("!");
    expect(formLabel("BULBASAUR", "BULBASAUR_NORMAL")).toBeNull();
    expect(formLabel("BULBASAUR", null)).toBeNull();
    expect(formLabel("MEWTWO", "MEWTWO_A")).toBe("Armored");
    expect(formLabel("NIDORAN_FEMALE", "NIDORAN_NORMAL")).toBeNull();
    expect(formLabel("MEOWTH", "MEOWTH_GALARIAN")).toBe("Galar");
    expect(formLabel("ZYGARDE", "ZYGARDE_COMPLETE_TEN_PERCENT")).toBe("Complete (10%)");
    expect(formLabel("SPINDA", "SPINDA_00")).toBe("Pattern 1");
    expect(formLabel("SPINDA", "SPINDA_19")).toBe("Pattern 20");
    expect(formLabel("PIKACHU", "PIKACHU_GOFEST_2024_STIARA")).toBe("GO Fest 2024 Stiara");
    expect(formLabel("PIKACHU", "PIKACHU_GOTOUR_2024_A_02")).toBe("GO Tour 2024 A 2");
    expect(formLabel("PIKACHU", "PIKACHU_WCS_2022")).toBe("Worlds 2022");
    expect(formLabel("PIKACHU", "PIKACHU_TSHIRT_01")).toBe("T-shirt 1");
    expect(formLabel("PIKACHU", "PIKACHU_FLYING_5TH_ANNIV")).toBe("Flying 5th Anniversary");
    expect(displayName({ name: "Raichu", form: "Alola" })).toBe("Raichu (Alola)");
  });
});

describe("searchPokemon", () => {
  const ids = (query: string, options = {}) =>
    searchPokemon(SAMPLE_POKEMON, query, options).map((p) => p.id);

  it("puts exact names first, then names starting with it, then the rest", () => {
    expect(ids("mew")).toEqual(["MEW", "MEWTWO"]);
    expect(ids("chu")).toEqual(["PIKACHU", "RAICHU", "RAICHU_ALOLA"]);
  });

  it("ignores case, accents and punctuation", () => {
    expect(ids("FLABEBE")).toEqual(["FLABEBE"]);
    expect(ids("mr mime")).toEqual(["MR_MIME"]);
    expect(ids("ho oh")).toEqual(["HO_OH"]);
    expect(ids("sirfetch'd")).toEqual(["SIRFETCHD"]);
  });

  it("finds forms by their label and Pokémon by dex number", () => {
    expect(ids("alola")).toEqual(["RAICHU_ALOLA"]);
    expect(ids("#25")).toEqual(["PIKACHU"]);
    expect(ids("6")).toEqual(["CHARIZARD"]);
  });

  it("forgives typos, after every real match", () => {
    expect(ids("rachu")).toEqual(["RAICHU", "RAICHU_ALOLA"]);
    expect(ids("pikahcu")).toEqual(["PIKACHU"]);
    // Closest first: one typo from Charizard, two from how Charmander begins.
    expect(ids("charzard")).toEqual(["CHARIZARD", "CHARMANDER"]);
    expect(ids("groudn")).toEqual(["GROUDON"]);
    // Names that start with the query come first (nothing else here is one typo away).
    expect(ids("raich")).toEqual(["RAICHU", "RAICHU_ALOLA"]);
    // Short queries (under 5 letters) don't guess.
    expect(ids("mewt")).toEqual(["MEWTWO"]);
    expect(ids("pik")).toEqual(["PIKACHU"]);
    expect(ids("xyz")).toEqual([]);
  });

  it("counts edits, stopping early past the most it cares about", () => {
    expect(editDistance("rachu", "raichu", 2)).toBe(1);
    expect(editDistance("pikahcu", "pikachu", 2)).toBe(1);
    expect(editDistance("abc", "xyz", 1)).toBe(2);
    expect(editDistance("same", "same", 1)).toBe(0);
  });

  it("leaves costumes out: they're picked from the Costume box", () => {
    expect(ids("fall 2019")).toEqual([]);
    expect(ids("pop star")).toEqual([]);
    expect(ids("", { type: "ELECTRIC" })).not.toContain("PIKACHU_FALL_2019");
  });

  it("filters by type and limits the results", () => {
    expect(ids("", { type: "GROUND" })).toEqual(["GROUDON", "MAMOSWINE", "EXCADRILL"]);
    // Plain Unown isn't in the game (only its letters are), so it isn't offered.
    expect(ids("unown", { limit: 3 })).toEqual(["UNOWN_A", "UNOWN_B", "UNOWN_C"]);
    expect(ids("nothing like this")).toEqual([]);
  });
});

describe("types", () => {
  it.each(POKEMON_TYPES)("keeps %s badge text readable", (type) => {
    const { background, text } = TYPE_INFO[type];
    expect(contrastRatio(background, text)).toBeGreaterThanOrEqual(4.5);
  });

  it("read the game data's names", () => {
    expect(parseGameType("POKEMON_TYPE_GRASS")).toBe("GRASS");
    expect(parseGameType("POKEMON_TYPE_SHADOW")).toBeNull();
    expect(parseGameType(undefined)).toBeNull();
    expect(TYPE_INFO.PSYCHIC.label).toBe("Psychic");
  });
});

describe("type slugs", () => {
  it("round-trip every type and refuse anything else", () => {
    for (const type of POKEMON_TYPES) expect(typeFromSlug(typeSlug(type))).toBe(type);
    expect(typeSlug("FIRE")).toBe("fire");
    expect(typeFromSlug("Fire")).toBe("FIRE");
    expect(typeFromSlug("fyre")).toBeNull();
    expect(typeFromSlug("")).toBeNull();
  });
});

describe("costumes", () => {
  it("offer the plain form first, then each costume in the game data's order", () => {
    expect(costumeChoices(SAMPLE_POKEMON, "PIKACHU").map((p) => [p.id, p.form])).toEqual([
      ["PIKACHU", null],
      ["PIKACHU_FALL_2019", "Fall 2019"],
      ["PIKACHU_POP_STAR", "Pop Star"],
    ]);
  });

  it("are the same when it's already in one", () => {
    expect(costumeChoices(SAMPLE_POKEMON, "PIKACHU_POP_STAR")).toEqual(
      costumeChoices(SAMPLE_POKEMON, "PIKACHU"),
    );
  });

  it("are empty for a Pokémon without costumes, even one with other forms", () => {
    expect(costumeChoices(SAMPLE_POKEMON, "RAICHU")).toEqual([]);
    expect(costumeChoices(SAMPLE_POKEMON, "RAICHU_ALOLA")).toEqual([]);
    expect(costumeChoices(SAMPLE_POKEMON, "MEWTWO")).toEqual([]);
    expect(costumeChoices(SAMPLE_POKEMON, "NOPE")).toEqual([]);
  });

  it("belong to the form they're named after", () => {
    const sample = SAMPLE_POKEMON[0]!;
    const entry = (id: string, form: string | null, costume = false) => ({
      ...sample,
      id,
      species: "WOOPER",
      form,
      costume,
    });
    const list = [
      entry("WOOPER", null),
      entry("WOOPER_PALDEA", "Paldea"),
      entry("WOOPER_PALDEA_WINTER_2026_01", "Paldea Winter 2026", true),
      entry("WOOPER_FALL_2023", "Fall 2023", true),
    ];
    const choices = (id: string) => costumeChoices(list, id).map((p) => p.id);
    const paldean = ["WOOPER_PALDEA", "WOOPER_PALDEA_WINTER_2026_01"];
    expect(choices("WOOPER_PALDEA")).toEqual(paldean);
    expect(choices("WOOPER_PALDEA_WINTER_2026_01")).toEqual(paldean);
    expect(choices("WOOPER")).toEqual(["WOOPER", "WOOPER_FALL_2023"]);
    expect(choices("WOOPER_FALL_2023")).toEqual(["WOOPER", "WOOPER_FALL_2023"]);
  });

  it("belong to the form with their types, or their letter, when the id doesn't name it", () => {
    const entry = (id: string, extra: Partial<PokemonEntry> = {}): PokemonEntry => ({
      ...SAMPLE_POKEMON[0]!,
      id,
      species: id.split("_")[0]!,
      form: id.includes("_") ? id : null,
      types: ["GHOST"],
      costume: id.includes("2026"),
      ...extra,
    });
    const list = [
      entry("CORSOLA", { types: ["WATER", "ROCK"] }),
      entry("CORSOLA_GALARIAN"),
      entry("CORSOLA_SPRING_2026"),
      entry("CORSOLA_FALL_2026", { types: ["WATER", "ROCK"] }),
      entry("SINISTEA", { formOnly: true }),
      entry("SINISTEA_ANTIQUE"),
      entry("SINISTEA_A_HALLOWEEN_2026_01"),
      entry("SINISTEA_PHONY"),
      entry("SINISTEA_P_HALLOWEEN_2026_01"),
    ];
    const choices = (id: string) => costumeChoices(list, id).map((p) => p.id);
    expect(choices("CORSOLA_GALARIAN")).toEqual(["CORSOLA_GALARIAN", "CORSOLA_SPRING_2026"]);
    expect(choices("CORSOLA")).toEqual(["CORSOLA", "CORSOLA_FALL_2026"]);
    expect(choices("SINISTEA_ANTIQUE")).toEqual([
      "SINISTEA_ANTIQUE",
      "SINISTEA_A_HALLOWEEN_2026_01",
    ]);
    expect(choices("SINISTEA_PHONY")).toEqual(["SINISTEA_PHONY", "SINISTEA_P_HALLOWEEN_2026_01"]);
  });
});
