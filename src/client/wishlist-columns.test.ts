import { describe, expect, it } from "vitest";
import {
  chipsToFilter,
  columnsOnPage,
  filterToChips,
  pageShows,
  type WishlistColumn,
  type WishlistTag,
} from "./wishlist-columns";
import { ownedPokemon } from "@/lib/owned-pokemon";
import type { WishlistFilterChip } from "@/lib/wishlist";
import type { PickedPokemon } from "./components/PokemonPicker";

const species = (id: string, name: string, dex: number, legendary = false) =>
  ({ id, name, dex, species: id, form: null, legendary }) as unknown as PickedPokemon;

const column = (
  id: string,
  pokemon: PickedPokemon,
  extra: Partial<WishlistColumn> & { shiny?: boolean } = {},
): WishlistColumn => ({
  id,
  count: 1,
  pokemon: { ...ownedPokemon(pokemon.id), shiny: !!extra.shiny, pokemon },
  ...extra,
});

const tags: WishlistTag[] = [
  { __typename: "WishlistTag", id: "t1", name: "Swords", color: "#000000", textColor: "#ffffff" },
];
const zacian = column("z", species("ZACIAN", "Zacian", 888, true), { tagIds: ["t1"] });
const pikachu = column("p", species("PIKACHU", "Pikachu", 25), { shiny: true, label: "Sparky" });
const eevee = column("e", species("EEVEE", "Eevee", 133), { note: "for Misty" });
const columns = [zacian, pikachu, eevee];
const context = { columns, tags };
const shows = (filter: WishlistFilterChip[]) =>
  columns.filter((c) => pageShows({ filter }, c, context)).map((c) => c.id);

describe("Wishlist page filters", () => {
  it("shows every column with no parts, and any column one part matches", () => {
    expect(shows([])).toEqual(["z", "p", "e"]);
    expect(shows([{ kind: "TAG", value: "t1" }])).toEqual(["z"]);
    expect(shows([{ kind: "FLAG", value: "shiny" }])).toEqual(["p"]);
    expect(shows([{ kind: "FLAG", value: "legendary" }])).toEqual(["z"]);
    expect(shows([{ kind: "COLUMN", value: "e" }])).toEqual(["e"]);
    expect(
      shows([
        { kind: "COLUMN", value: "e" },
        { kind: "FLAG", value: "shiny" },
      ]),
    ).toEqual(["p", "e"]);
  });

  it("matches text against names, own names, notes, tag names and dex numbers", () => {
    expect(shows([{ kind: "TEXT", value: "sparky" }])).toEqual(["p"]);
    expect(shows([{ kind: "TEXT", value: "misty" }])).toEqual(["e"]);
    expect(shows([{ kind: "TEXT", value: "swords" }])).toEqual(["z"]);
    expect(shows([{ kind: "TEXT", value: "#25" }])).toEqual(["p"]);
    expect(shows([{ kind: "TEXT", value: "zac, eev" }])).toEqual(["z", "e"]);
  });

  it("shows nothing when every part names something deleted", () => {
    expect(shows([{ kind: "TAG", value: "gone" }])).toEqual([]);
  });

  it("turns a filter into chips and back", () => {
    const filter: WishlistFilterChip[] = [
      { kind: "TAG", value: "t1" },
      { kind: "FLAG", value: "shiny" },
      { kind: "COLUMN", value: "e" },
      { kind: "TEXT", value: "Zac & shiny" },
    ];
    const chips = filterToChips(filter, context);
    expect(chips.map((c) => c.label)).toEqual(["Swords", "Shiny", "Eevee", "Zac & shiny"]);
    expect(chipsToFilter(chips)).toEqual(filter);
  });

  it("lists a page's columns in its own order", () => {
    const page = { filter: [], order: ["e", "z"] };
    expect(columnsOnPage(page, columns, tags).map((c) => c.id)).toEqual(["e", "z", "p"]);
    expect(columnsOnPage(null, columns, tags).map((c) => c.id)).toEqual(["z", "p", "e"]);
  });
});
