import { describe, expect, it } from "vitest";
import { SAMPLE_POKEMON } from "../server/pokemon/sample";
import { contrastRatio } from "./contrast";
import { displayName, formLabel, searchPokemon, speciesName } from "./pokemon";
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
    expect(displayName({ name: "Raichu", form: "Alola" })).toBe("Raichu (Alola)");
  });
});

describe("searchPokemon", () => {
  const ids = (query: string, options = {}) =>
    searchPokemon(SAMPLE_POKEMON, query, options).map((p) => p.id);

  it("puts exact names first, then names starting with it, then the rest", () => {
    expect(ids("mew")).toEqual(["MEW", "MEWTWO"]);
    expect(ids("chu")).toEqual(["PIKACHU", "RAICHU", "PIKACHU_FALL_2019", "RAICHU_ALOLA"]);
  });

  it("ignores case, accents and punctuation", () => {
    expect(ids("FLABEBE")).toEqual(["FLABEBE"]);
    expect(ids("mr mime")).toEqual(["MR_MIME"]);
    expect(ids("ho oh")).toEqual(["HO_OH"]);
    expect(ids("sirfetch'd")).toEqual(["SIRFETCHD"]);
  });

  it("finds forms by their label and Pokémon by dex number", () => {
    expect(ids("alola")).toEqual(["RAICHU_ALOLA"]);
    expect(ids("#25")).toEqual(["PIKACHU", "PIKACHU_FALL_2019"]);
    expect(ids("6")).toEqual(["CHARIZARD"]);
  });

  it("filters by type and limits the results", () => {
    expect(ids("", { type: "GROUND" })).toEqual(["GROUDON", "MAMOSWINE", "EXCADRILL"]);
    expect(ids("unown", { limit: 3 })).toEqual(["UNOWN", "UNOWN_A", "UNOWN_B"]);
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
