import { describe, expect, it } from "vitest";
import { combatPower, cpMultiplier, isLevel, levelsForCp } from "./cp";
import { moveName } from "./pokemon";

const CHARIZARD = { attack: 223, defense: 173, stamina: 186 };
const MEWTWO = { attack: 300, defense: 182, stamina: 214 };
const hundo = { attack: 15, defense: 15, stamina: 15 };

describe("CP", () => {
  it("matches the game for known Pokémon", () => {
    expect(combatPower(CHARIZARD, hundo, 40)).toBe(2889);
    expect(combatPower(MEWTWO, hundo, 40)).toBe(4178);
    expect(combatPower(MEWTWO, hundo, 50)).toBe(4724);
    // Raid catches: level 20 (and 25 weather boosted).
    expect(combatPower(MEWTWO, hundo, 20)).toBe(2387);
    expect(combatPower(MEWTWO, hundo, 25)).toBe(2984);
    // An owner's level 50 Kyogre at 4623 CP: 15/13/14 (Attack/Defense/HP), not 15/14/13.
    const KYOGRE = { attack: 270, defense: 228, stamina: 205 };
    expect(combatPower(KYOGRE, { attack: 15, defense: 13, stamina: 14 }, 50)).toBe(4623);
    expect(combatPower(KYOGRE, { attack: 15, defense: 14, stamina: 13 }, 50)).toBe(4622);
  });

  it("works out half levels between whole ones", () => {
    const half = cpMultiplier(40.5);
    expect(half).toBeGreaterThan(cpMultiplier(40));
    expect(half).toBeLessThan(cpMultiplier(41));
    expect(combatPower(CHARIZARD, hundo, 40.5)).toBeGreaterThan(2889);
  });

  it("works back from CP to the level", () => {
    expect(levelsForCp(CHARIZARD, hundo, 2889)).toEqual([40]);
    expect(levelsForCp(MEWTWO, hundo, 2387)).toEqual([20]);
    // A CP these IVs can't have at any level.
    expect(levelsForCp(CHARIZARD, hundo, 2890)).toEqual([]);
    // The floor of 10 CP fits several low levels, lowest first.
    const weak = { attack: 1, defense: 1, stamina: 1 };
    const zero = { attack: 0, defense: 0, stamina: 0 };
    expect(levelsForCp(weak, zero, 10).slice(0, 3)).toEqual([1, 1.5, 2]);
  });

  it("is at least 10 and only for real levels", () => {
    expect(
      combatPower({ attack: 1, defense: 1, stamina: 1 }, { attack: 0, defense: 0, stamina: 0 }, 1),
    ).toBe(10);
    expect([1, 1.5, 40, 51].every(isLevel)).toBe(true);
    expect([0, 0.5, 40.25, 51.5, 52].some(isLevel)).toBe(false);
    expect(() => cpMultiplier(52)).toThrow();
  });
});

describe("move names", () => {
  it("drop _FAST and read as words", () => {
    expect(moveName("FIRE_SPIN_FAST")).toBe("Fire Spin");
    expect(moveName("BLAST_BURN")).toBe("Blast Burn");
    expect(moveName("AURA_WHEEL_DARK")).toBe("Aura Wheel");
  });
});
