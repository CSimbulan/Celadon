import { describe, expect, it } from "vitest";
import { outboxComparator, type OutboxPokemonSort } from "./trade";

type Entry = {
  id: string;
  name: string;
  dex: number | null;
  quantity: number;
  createdAt: string;
  position?: number | null;
};

const at = (day: number) => `2026-01-${String(day).padStart(2, "0")}T00:00:00.000Z`;
const ENTRIES: Entry[] = [
  { id: "a", name: "Pikachu", dex: 25, quantity: 1, createdAt: at(3), position: 1 },
  { id: "b", name: "Bulbasaur", dex: 1, quantity: 5, createdAt: at(1), position: null },
  { id: "c", name: "Eevee", dex: 133, quantity: 5, createdAt: at(2), position: 0 },
  { id: "d", name: "Abra", dex: 63, quantity: 2, createdAt: at(4) },
];

const order = (sort: OutboxPokemonSort) =>
  [...ENTRIES]
    .sort(outboxComparator<Entry>(sort, { dexOf: (e) => e.dex, nameOf: (e) => e.name }))
    .map((e) => e.name);

describe("outboxComparator", () => {
  it("puts dragged Pokémon first in Your Order, then the rest oldest first", () => {
    expect(order("own")).toEqual(["Eevee", "Pikachu", "Bulbasaur", "Abra"]);
  });

  it("sorts by Pokédex number, name, quantity (most first) and date added", () => {
    expect(order("dex")).toEqual(["Bulbasaur", "Pikachu", "Abra", "Eevee"]);
    expect(order("name")).toEqual(["Abra", "Bulbasaur", "Eevee", "Pikachu"]);
    // A tie in quantity falls back to the Pokédex number.
    expect(order("quantity")).toEqual(["Bulbasaur", "Eevee", "Abra", "Pikachu"]);
    expect(order("added")).toEqual(["Bulbasaur", "Eevee", "Pikachu", "Abra"]);
  });

  it("puts Pokémon without data after the rest in Pokédex order", () => {
    const missing: Entry = { id: "z", name: "Missing", dex: null, quantity: 1, createdAt: at(1) };
    const sorted = [missing, ...ENTRIES].sort(
      outboxComparator<Entry>("dex", { dexOf: (e) => e.dex, nameOf: (e) => e.name }),
    );
    expect(sorted.at(-1)).toBe(missing);
  });
});
