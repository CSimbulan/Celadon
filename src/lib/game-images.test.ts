import { describe, expect, it } from "vitest";
import { TRACKED_COUNTS } from "./accounts";
import {
  gameImage,
  ITEM_ICONS,
  pokemonImage,
  TEAM_BACKGROUNDS,
  TEAM_EMBLEMS,
  TYPE_BACKGROUNDS,
  TYPE_ICONS,
} from "./game-images";
import { POKEMON_TYPES } from "./pokemon-types";
import { TEAMS } from "./teams";

describe("game images", () => {
  it("has an image for every team and type", () => {
    expect(Object.keys(TEAM_EMBLEMS).sort()).toEqual([...TEAMS].sort());
    expect(Object.keys(TEAM_BACKGROUNDS).sort()).toEqual([...TEAMS].sort());
    expect(Object.keys(TYPE_ICONS).sort()).toEqual([...POKEMON_TYPES].sort());
    expect(Object.keys(TYPE_BACKGROUNDS).sort()).toEqual([...POKEMON_TYPES, "DEFAULT"].sort());
  });

  it("points each one at its own file in the right folder", () => {
    const all = [
      ...Object.values(TEAM_EMBLEMS),
      ...Object.values(TEAM_BACKGROUNDS),
      ...Object.values(TYPE_ICONS),
      ...Object.values(TYPE_BACKGROUNDS),
    ];
    expect(new Set(all).size).toBe(all.length);
    expect(TYPE_ICONS.FIRE).toMatch(/^v\d+\/Pokemon-Go-Assets\/types\/fire_[a-z0-9]+\.png$/);
    expect(TEAM_EMBLEMS.MYSTIC).toMatch(/\/teams\/mystic_/);
  });

  it("builds URLs with automatic format and an optional width", () => {
    expect(gameImage(TYPE_ICONS.FIRE)).toMatch(
      /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/f_auto,q_auto\/v\d+\/Pokemon-Go-Assets\/types\/fire_/,
    );
    expect(gameImage(TYPE_ICONS.FIRE, { width: 16 })).toContain("/f_auto,q_auto,w_32/");
    // A width and a height crop to exactly that box (doubled), from the middle.
    expect(gameImage(TEAM_BACKGROUNDS.VALOR, { width: 640, height: 56 })).toContain(
      "/c_fill,g_center,f_auto,q_auto,w_1280,h_112/",
    );
  });

  it("has an item picture for every count, trimmed so they look the same size", () => {
    expect(Object.keys(ITEM_ICONS).sort()).toEqual([...TRACKED_COUNTS].sort());
    const all = Object.values(ITEM_ICONS);
    expect(new Set(all).size).toBe(all.length);
    for (const path of all) expect(path).toMatch(/Pokemon-Go-Assets\/items\/[a-z-]+\.png$/);
    expect(gameImage(ITEM_ICONS.coins, { width: 36, trim: true })).toMatch(
      /\/image\/upload\/e_trim\/f_auto,q_auto,w_72\/Pokemon-Go-Assets\/items\/coins\.png$/,
    );
  });

  it("trims and fits a Pokémon icon into a square, without cropping", () => {
    expect(pokemonImage("pm890.icon.png")).toBe(
      "https://res.cloudinary.com/dqhd5slcy/image/upload/e_trim/c_fit,w_96,h_96,f_auto,q_auto/Pokemon/pm890.icon.png",
    );
    expect(pokemonImage("pm890.icon.png", 144)).toContain("/c_fit,w_288,h_288,");
  });

  it("uses the name an icon was uploaded under when it differs (regular Kyurem)", () => {
    expect(pokemonImage("pm646.icon.png")).toMatch(/\/Pokemon\/pm646\.fNORMAL\.icon\.png$/);
    expect(pokemonImage("pm649.s.icon.png")).toMatch(/\/Pokemon\/pm649\.fNORMAL\.s\.icon\.png$/);
  });
});
