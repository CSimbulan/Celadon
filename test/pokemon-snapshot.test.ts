import { describe, expect, it } from "vitest";
import { CACHE_ID, listHash } from "../src/server/pokemon";
import snapshot from "../src/server/pokemon/snapshot.json";
import type { PokemonEntry } from "../src/lib/pokemon";

// The real Pokémon list every deployment carries (test/pokemon.test.ts covers when it's used).

const entries = snapshot.entries as unknown as PokemonEntry[];

describe("snapshot.json", () => {
  it("is made for the current CACHE_ID (if not: npm run data:pokemon-snapshot)", () => {
    expect(snapshot.id).toBe(CACHE_ID);
  });

  it("is a whole list, as the script saved it", () => {
    expect(entries.length).toBeGreaterThan(1500);
    expect(new Set(entries.map((p) => p.id)).size).toBe(entries.length);
    expect(entries.find((p) => p.id === "PIKACHU")).toMatchObject({ dex: 25, name: "Pikachu" });
    expect(snapshot.hash).toBe(listHash(entries));
  });
});
