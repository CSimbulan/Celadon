import { describe, expect, it } from "vitest";
import { SAMPLE_POKEMON } from "../server/pokemon/sample";
import { MOVE_TYPES } from "./move-types";
import { POKEMON_TYPES } from "./pokemon-types";

describe("move types", () => {
  it("knows a move's type", () => {
    expect(MOVE_TYPES.FIRE_SPIN_FAST).toBe("FIRE");
    expect(MOVE_TYPES.BLAST_BURN).toBe("FIRE");
  });

  it("knows the type of moves added by hand", () => {
    expect(MOVE_TYPES.KOWTOW_CLEAVE).toBe("DARK");
  });

  it("only uses real types", () => {
    for (const type of Object.values(MOVE_TYPES)) expect(POKEMON_TYPES).toContain(type);
  });

  it("has a type for every move the sample Pokémon know", () => {
    const moves = SAMPLE_POKEMON.flatMap((p) => [...p.fastMoves, ...p.chargedMoves]);
    expect(moves.filter((m) => !MOVE_TYPES[m])).toEqual([]);
  });
});
