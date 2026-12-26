import { describe, expect, it } from "vitest";
import {
  battlePartySchema,
  copyForParty,
  importChoices,
  importSources,
  needsWork,
  PARTY_TYPES,
  partyTypeFromSlug,
  partyTypeLabel,
  pickerType,
  ratingOf,
  type PartyType,
} from "./battle";

describe("party types", () => {
  it("are the 18 types, Normal last, then Generic", () => {
    expect(PARTY_TYPES).toHaveLength(19);
    expect(new Set(PARTY_TYPES).size).toBe(19);
    expect(PARTY_TYPES.slice(0, 2)).toEqual(["FIRE", "WATER"]);
    expect(PARTY_TYPES.slice(-2)).toEqual(["NORMAL", "GENERIC"]);
    expect(partyTypeLabel("GENERIC")).toBe("Generic");
    expect(partyTypeLabel("FIRE")).toBe("Fire");
  });

  it("read from URLs", () => {
    expect(partyTypeFromSlug("generic")).toBe("GENERIC");
    expect(partyTypeFromSlug("fire")).toBe("FIRE");
    expect(partyTypeFromSlug("nope")).toBeNull();
  });

  it("narrow the search to their own type when asked (Generic has none)", () => {
    expect(pickerType("FIRE")).toBe("FIRE");
    expect(pickerType("GENERIC")).toBeUndefined();
  });
});
import {
  BATTLE_FLAGS,
  detailsShape,
  flagsOf,
  ownedKey,
  ownedPokemon,
  ownedPokemonSchema,
  PARTY_FLAGS,
  setBackground,
  setFlag,
  sizeOf,
} from "./owned-pokemon";

describe("owned Pokémon", () => {
  it("starts with no tags", () => {
    expect(flagsOf(ownedPokemon("CHARIZARD"))).toEqual([]);
  });

  it("turns off tags that can't go together", () => {
    let p = setFlag(ownedPokemon("CHARIZARD"), "shadow", true);
    expect(flagsOf(p)).toEqual(["shadow"]);
    p = setFlag(p, "purified", true);
    expect(flagsOf(p)).toEqual(["purified"]);
    p = setFlag(p, "mega", true);
    expect(flagsOf(p)).toEqual(["purified", "mega"]);
    p = setFlag(p, "gigantamax", true);
    expect(flagsOf(p)).toEqual(["purified", "gigantamax"]);
    p = setFlag(p, "dynamax", true);
    expect(flagsOf(p)).toEqual(["purified", "dynamax"]);
    p = setFlag(p, "dynamax", false);
    expect(flagsOf(p)).toEqual(["purified"]);
    // A Pokémon is XXS or XXL, never both.
    p = setFlag(setFlag(p, "xxs", true), "xxl", true);
    expect(flagsOf(p)).toEqual(["purified", "xxl"]);
    expect(
      ownedPokemonSchema.safeParse({ pokemonId: "WAILORD", xxs: true, xxl: true }).success,
    ).toBe(false);
  });

  it("offers a size on party Pokémon, XXS or XXL, beside any other tag", () => {
    expect(PARTY_FLAGS).toEqual(expect.arrayContaining(["xxs", "xxl"]));
    // The search and the party's one-line summary use these.
    expect(BATTLE_FLAGS).toEqual(expect.arrayContaining(["xxs", "xxl"]));
    let p = ownedPokemon("CHARIZARD");
    expect(sizeOf(p)).toBeNull();
    p = setFlag(setFlag(p, "shadow", true), "xxs", true);
    expect(sizeOf(p)).toBe("xxs");
    p = setFlag(p, "xxl", true);
    expect(sizeOf(p)).toBe("xxl");
    expect(flagsOf(p)).toEqual(["shadow", "xxl"]);
    expect(sizeOf(setFlag(p, "xxl", false))).toBeNull();
  });

  it("keeps shadow Pokémon from being lucky, and gives matching Pokémon the same key", () => {
    let p = setFlag(ownedPokemon("EEVEE"), "lucky", true);
    p = setFlag(p, "shadow", true);
    expect(flagsOf(p)).toEqual(["shadow"]);
    p = setFlag(setFlag(p, "lucky", true), "shiny", true);
    expect(flagsOf(p)).toEqual(["shiny", "lucky"]);
    expect(ownedKey(p)).toBe("EEVEE|shiny,lucky");
    expect(ownedKey(setFlag(setFlag(ownedPokemon("EEVEE"), "shiny", true), "lucky", true))).toBe(
      ownedKey(p),
    );
  });

  it("says what a number box needs when it holds something that isn't a number", () => {
    const message = (field: "level" | "cp" | "ivAttack", value: unknown) =>
      detailsShape[field].safeParse(value).error?.issues[0]?.message;
    expect(message("cp", NaN)).toBe("CP is a whole number");
    expect(message("level", NaN)).toBe("Levels go from 1 to 51 in half steps");
    expect(message("ivAttack", NaN)).toBe("IVs go from 0 to 15");
    expect(message("cp", 1500)).toBeUndefined();
  });

  it("have the Background tag when a background is picked, and only then", () => {
    const card = "lc_GoFest2024_madrid";
    const picked = setBackground(ownedPokemon("EEVEE"), card);
    expect(picked).toMatchObject({ locationCard: card, background: true });
    expect(setBackground(picked, null)).toEqual(ownedPokemon("EEVEE"));
    // Saved together, whatever was sent.
    const saved = (p: object) => ownedPokemonSchema.parse({ pokemonId: "EEVEE", ...p }).background;
    expect(saved({ locationCard: card })).toBe(true);
    expect(saved({ locationCard: card, background: false })).toBe(true);
    expect(saved({})).toBe(false);
    // One tagged by hand, before the tag followed the pick.
    expect(saved({ background: true })).toBe(true);
  });

  it("validates ids and refuses clashing tags", () => {
    expect(ownedPokemonSchema.safeParse({ pokemonId: "RAICHU_ALOLA" }).data).toEqual(
      ownedPokemon("RAICHU_ALOLA"),
    );
    expect(ownedPokemonSchema.safeParse({ pokemonId: "raichu" }).success).toBe(false);
    expect(ownedPokemonSchema.safeParse({ pokemonId: "" }).success).toBe(false);
    expect(
      ownedPokemonSchema.safeParse({ pokemonId: "MEWTWO", shadow: true, purified: true }).success,
    ).toBe(false);
    expect(
      ownedPokemonSchema.safeParse({ pokemonId: "MEWTWO", shadow: true, dynamax: true }).success,
    ).toBe(true);
  });
});

describe("battle parties", () => {
  it("counts unrated, C and D parties as needing work", () => {
    expect([null, "S", "A", "B", "C", "D"].map((r) => needsWork(r as never))).toEqual([
      true,
      false,
      false,
      false,
      true,
      true,
    ]);
  });

  it("reads ratings from before the ranks as not rated", () => {
    expect(["S", "D", "STRONG", "OK", "NEEDS_WORK", null].map(ratingOf)).toEqual([
      "S",
      "D",
      null,
      null,
      null,
      null,
    ]);
  });

  it("holds at most six Pokémon", () => {
    const six = Array.from({ length: 6 }, () => ({ pokemonId: "CHARMANDER" }));
    expect(battlePartySchema.safeParse({ members: six, rating: "B" }).success).toBe(true);
    expect(battlePartySchema.safeParse({ members: six, rating: "OK" }).success).toBe(false);
    expect(
      battlePartySchema.safeParse({ members: [...six, { pokemonId: "HO_OH" }], rating: null })
        .success,
    ).toBe(false);
  });
});

describe("importing from another party", () => {
  const party = (type: PartyType, n: number) => ({ type, members: Array<null>(n).fill(null) });

  it("offers the account's other parties with Pokémon, in type order", () => {
    const parties = [party("GENERIC", 2), party("FIRE", 3), party("WATER", 0), party("GRASS", 1)];
    expect(importSources(parties, "FIRE").map((p) => p.type)).toEqual(["GRASS", "GENERIC"]);
    expect(importSources(parties, "GENERIC").map((p) => p.type)).toEqual(["FIRE", "GRASS"]);
    expect(importSources([party("FIRE", 3)], "FIRE")).toEqual([]);
  });

  it("marks Pokémon already in the party and ticks only as many as fit", () => {
    const charizard = { ...setFlag(ownedPokemon("CHARIZARD"), "shadow", true), id: "a" };
    const current = [{ ...charizard, id: "b" }, ownedPokemon("MOLTRES"), ownedPokemon("HO_OH")];
    const source = [
      charizard,
      ownedPokemon("CHARIZARD"), // not shadow: a different one
      setFlag(charizard, "xxl", true), // its size too
      { ...ownedPokemon("MOLTRES"), level: 40 }, // with details: a different one
      ownedPokemon("RESHIRAM"),
    ];
    expect(importChoices(current, source).map((c) => [c.already, c.ticked])).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [false, true],
      [false, false], // no room left: 3 + 3 = 6
    ]);
    expect(importChoices([], [charizard])).toEqual([
      { pokemon: charizard, already: false, ticked: true },
    ]);
  });

  it("copies keep the tags and details under a new id", () => {
    const tagged = setFlag(setFlag(ownedPokemon("CHARIZARD"), "shiny", true), "xxl", true);
    const original = { ...tagged, id: "a", level: 50 };
    const copy = copyForParty(original, "b");
    expect(copy).toEqual({ ...original, id: "b" });
    expect(original.id).toBe("a");
  });
});
