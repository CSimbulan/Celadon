import { describe, expect, it } from "vitest";
import { costumeChoices, searchPokemon, type PokemonEntry } from "../src/lib/pokemon";
import { oldCostumeLabel, withPictures } from "../src/server/pokemon/pictures";
import { UPLOADED_ICONS } from "../src/server/pokemon/uploaded-icons";

// How the server picks each Pokémon's pictures from the ones really uploaded
// (src/server/pokemon/pictures.ts).

/** A Pokémon entry with the game data's own icon names. */
function entry(id: string, dex: number, form: string | null, extra: Partial<PokemonEntry> = {}) {
  const species = extra.species ?? id.split("_")[0]!;
  const file = form ? `pm${dex}.f${id.slice(species.length + 1)}` : `pm${dex}`;
  return {
    id,
    dex,
    species,
    name: species[0] + species.slice(1).toLowerCase(),
    form,
    types: ["NORMAL"],
    pokemonClass: null,
    costume: false,
    icon: `${file}.icon.png`,
    shinyIcon: `${file}.s.icon.png`,
    stats: null,
    fastMoves: ["TACKLE_FAST"],
    chargedMoves: [],
    eliteMoves: [],
    ...extra,
  } satisfies PokemonEntry;
}

const pictures = (entries: PokemonEntry[], uploaded: string[]) =>
  withPictures(entries, new Set(uploaded));
const byId = (list: PokemonEntry[], id: string) => list.find((e) => e.id === id)!;

describe("pictures", () => {
  it("are null when nothing is uploaded, so the dex number shows at once", () => {
    const [p] = pictures([entry("OGERPON", 1017, null)], []);
    expect(p).toMatchObject({ icon: null, shinyIcon: null, megaIcon: null, femaleIcon: null });
  });

  it("keep a Pokémon's own picture, without borrowing another's shiny", () => {
    const list = pictures(
      [entry("PIKACHU", 25, null), entry("PIKACHU_POP_STAR", 25, "Pop Star", { costume: true })],
      ["pm25.icon.png", "pm25.s.icon.png", "pm25.fPOP_STAR.icon.png"],
    );
    expect(byId(list, "PIKACHU")).toMatchObject({
      icon: "pm25.icon.png",
      shinyIcon: "pm25.s.icon.png",
    });
    // Its shiny isn't uploaded: the avatar falls back to its own normal picture.
    expect(byId(list, "PIKACHU_POP_STAR")).toMatchObject({
      icon: "pm25.fPOP_STAR.icon.png",
      shinyIcon: null,
    });
  });

  it("show the plain Pokémon's picture for a form without one", () => {
    const list = pictures(
      [entry("SPINDA", 327, null, { formOnly: true }), entry("SPINDA_00", 327, "Pattern 1")],
      ["pm327.icon.png", "pm327.s.icon.png"],
    );
    expect(byId(list, "SPINDA_00")).toMatchObject({
      icon: "pm327.icon.png",
      shinyIcon: "pm327.s.icon.png",
    });
  });

  it("show the first form's picture for a form whose plain Pokémon has none", () => {
    const list = pictures(
      [
        entry("SPINDA", 327, null, { formOnly: true }),
        entry("SPINDA_00", 327, "Pattern 1"),
        entry("SPINDA_15", 327, "Pattern 16"),
      ],
      ["pm327.f00.icon.png"],
    );
    expect(byId(list, "SPINDA").icon).toBe("pm327.f00.icon.png");
    expect(byId(list, "SPINDA_15")).toMatchObject({ icon: "pm327.f00.icon.png", shinyIcon: null });
  });

  it("show the first form's picture for a plain entry the game only has in its forms", () => {
    const list = pictures(
      [
        entry("VIVILLON", 666, null, { formOnly: true }),
        entry("VIVILLON_ARCHIPELAGO", 666, "Archipelago"),
        entry("VIVILLON_MEADOW", 666, "Meadow"),
      ],
      ["pm666.fMEADOW.icon.png", "pm666.fMEADOW.s.icon.png"],
    );
    expect(byId(list, "VIVILLON")).toMatchObject({
      icon: "pm666.fMEADOW.icon.png",
      shinyIcon: "pm666.fMEADOW.s.icon.png",
    });
    // Archipelago's own picture isn't uploaded, and the plain one has none of its own either.
    expect(byId(list, "VIVILLON_ARCHIPELAGO").icon).toBe("pm666.fMEADOW.icon.png");
    // Saved ones still show, but the search offers the patterns.
    expect(searchPokemon(list, "vivillon").map((e) => e.id)).toEqual([
      "VIVILLON_ARCHIPELAGO",
      "VIVILLON_MEADOW",
    ]);
  });

  it("find Mega, Primal and Gigantamax pictures for the Pokémon itself", () => {
    const list = pictures(
      [
        entry("CHARIZARD", 6, null),
        entry("KYOGRE", 382, null),
        entry("PIKACHU", 25, null),
        entry("PIKACHU_POP_STAR", 25, "Pop Star", { costume: true }),
        entry("TOXTRICITY", 849, null, { formOnly: true }),
        entry("TOXTRICITY_AMPED", 849, "Amped"),
      ],
      [
        "pm6.fMEGA_X.icon.png",
        "pm6.fMEGA_X.s.icon.png",
        "pm6.fMEGA_Y.icon.png",
        "pm6.fGIGANTAMAX.icon.png",
        "pm382.fPRIMAL.icon.png",
        "pm25.fGIGANTAMAX.icon.png",
        "pm849.fGIGANTAMAX.icon.png",
      ],
    );
    expect(byId(list, "CHARIZARD")).toMatchObject({
      megaIcon: "pm6.fMEGA_X.icon.png",
      megaShinyIcon: "pm6.fMEGA_X.s.icon.png",
      gigantamaxIcon: "pm6.fGIGANTAMAX.icon.png",
      gigantamaxShinyIcon: null,
    });
    expect(byId(list, "KYOGRE").megaIcon).toBe("pm382.fPRIMAL.icon.png");
    expect(byId(list, "PIKACHU").gigantamaxIcon).toBe("pm25.fGIGANTAMAX.icon.png");
    // A costume can't Gigantamax; Toxtricity's forms can (the plain one isn't in the game).
    expect(byId(list, "PIKACHU_POP_STAR").gigantamaxIcon).toBeNull();
    expect(byId(list, "TOXTRICITY_AMPED").gigantamaxIcon).toBe("pm849.fGIGANTAMAX.icon.png");
  });

  it("find female pictures, for costumes too", () => {
    const list = pictures(
      [entry("PIKACHU", 25, null), entry("RAICHU", 26, null)],
      [
        "pm25.icon.png",
        "pm25.g2.icon.png",
        "pm25.g2.s.icon.png",
        "pm25.cHOLIDAY_2016.icon.png",
        "pm25.cHOLIDAY_2016.g2.icon.png",
        "pm26.icon.png",
      ],
    );
    expect(byId(list, "PIKACHU")).toMatchObject({
      femaleIcon: "pm25.g2.icon.png",
      femaleShinyIcon: "pm25.g2.s.icon.png",
    });
    expect(byId(list, "PIKACHU_HOLIDAY_2016").femaleIcon).toBe("pm25.cHOLIDAY_2016.g2.icon.png");
    expect(byId(list, "RAICHU").femaleIcon).toBeNull();
  });
});

describe("older costumes", () => {
  it("are named from the picture, without the game's no-evolve mark", () => {
    expect(oldCostumeLabel("PIKACHU", "HOLIDAY_2016")).toBe("Holiday 2016");
    expect(oldCostumeLabel("BULBASAUR", "JAN_2020_NOEVOLVE")).toBe("Jan 2020");
    expect(oldCostumeLabel("EEVEE", "May_2023")).toBe("May 2023");
    expect(oldCostumeLabel("PIKACHU", "GOFEST_2022_NOEVOLVE")).toBe("GO Fest 2022");
  });

  it("become costumes of their Pokémon, after the game data's own", () => {
    const pikachu = entry("PIKACHU", 25, null, {
      stats: { attack: 112, defense: 96, stamina: 111 },
    });
    const list = pictures(
      [
        pikachu,
        entry("PIKACHU_GOFEST_2022", 25, "GO Fest 2022", { costume: true }),
        entry("RAICHU", 26, null),
      ],
      [
        "pm25.icon.png",
        "pm25.cHOLIDAY_2016.icon.png",
        "pm25.cHOLIDAY_2016.s.icon.png",
        // The same costume as the game data's: left out.
        "pm25.cGOFEST_2022_NOEVOLVE.icon.png",
        // Combined with a form: left out.
        "pm77.fGALARIAN.cGOFEST_2021_NOEVOLVE.icon.png",
        // No such Pokémon in the list: left out.
        "pm9999.cANY.icon.png",
      ],
    );
    expect(list.map((e) => e.id)).toEqual([
      "PIKACHU",
      "PIKACHU_GOFEST_2022",
      "PIKACHU_HOLIDAY_2016",
      "RAICHU",
    ]);
    expect(byId(list, "PIKACHU_HOLIDAY_2016")).toMatchObject({
      species: "PIKACHU",
      form: "Holiday 2016",
      costume: true,
      icon: "pm25.cHOLIDAY_2016.icon.png",
      shinyIcon: "pm25.cHOLIDAY_2016.s.icon.png",
      stats: pikachu.stats,
      fastMoves: ["TACKLE_FAST"],
    });
    expect(costumeChoices(list, "PIKACHU").map((e) => e.form)).toEqual([
      null,
      "GO Fest 2022",
      "Holiday 2016",
    ]);
  });
});

describe("the uploaded list", () => {
  it("is generated from the folder: Pokémon icons only, no duplicates", () => {
    expect(UPLOADED_ICONS.size).toBeGreaterThan(3000);
    for (const name of UPLOADED_ICONS) expect(name).toMatch(/^pm\d+\.[\w.]*icon\.png$/);
  });
});
