import { graphql, type ExecutionResult } from "graphql";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connectDb } from "../src/server/db/connect";
import { PokemonCacheModel, UserModel } from "../src/server/db/models";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import {
  CACHE_ID,
  listHash,
  OLD_MEMORY_MS,
  pokemonIndex,
  resetPokemonMemory,
  SAVED_TTL_MS,
} from "../src/server/pokemon";
import { costumeChoices, searchPokemon } from "../src/lib/pokemon";
import { parsePokemonList } from "../src/server/pokemon/parse";

// The uploaded pictures, fixed here so the tests don't follow the owner's real folder (see
// test/pokemon-pictures.test.ts for how they're picked).
vi.mock("../src/server/pokemon/uploaded-icons", () => ({
  UPLOADED_ICONS: new Set([
    "pm19.icon.png",
    "pm19.s.icon.png",
    "pm19.fALOLA.icon.png",
    "pm19.fALOLA.s.icon.png",
    "pm25.icon.png",
    "pm25.s.icon.png",
    "pm150.icon.png",
    "pm151.icon.png",
    "pm151.s.icon.png",
  ]),
}));

// A tiny list in place of the one deployments carry (test/pokemon-snapshot.test.ts checks that).
vi.mock("../src/server/pokemon/snapshot.json", () => ({
  default: { id: "snapshot", hash: "snapshot-hash", entries: [{ id: "SNAPSHOT_MON", icon: "" }] },
}));

// The Pokémon list: parsing pokemon-go-api's data, where the list comes from (memory, MongoDB, the
// snapshot) and how it's refreshed, and the GraphQL fields. The API itself is never called: fetch
// is replaced in each test.

let mongo: MongoMemoryServer;
let userId: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // The Pokémon cache connects with MONGODB_URI itself.
  process.env.MONGODB_URI = mongo.getUri("celadon-pokemon-test");
  await connectDb(process.env.MONGODB_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await mongoose.connection.db!.dropDatabase();
  userId = (await UserModel.create({ email: "ann@example.com", name: "Ann" }))._id.toString();
  resetPokemonMemory();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  resetPokemonMemory();
});

/** A trimmed-down `GET /pokemon?full=true` answer, shaped like the real one. */
const API_LIST = [
  {
    templateId: "V0019_POKEMON_RATTATA",
    pokemonId: "RATTATA",
    dexNumber: 19,
    data: {
      pokemonSettings: {
        pokemonId: "RATTATA",
        type: "POKEMON_TYPE_NORMAL",
        stats: { baseStamina: 102, baseAttack: 103, baseDefense: 70 },
        quickMoves: ["TACKLE_FAST", "QUICK_ATTACK_FAST"],
        cinematicMoves: ["DIG", "BODY_SLAM"],
        eliteCinematicMove: ["HYPER_FANG"],
        shadow: { shadowChargeMove: "FRUSTRATION", purifiedChargeMove: "RETURN" },
      },
      formSettings: { forms: [{ form: "RATTATA_NORMAL" }, { form: "RATTATA_ALOLA" }] },
      assetData: { fileNames: ["pm19.icon.png", "pm19.s.icon.png"] },
    },
    forms: [
      {
        templateId: "V0019_POKEMON_RATTATA_NORMAL",
        form: "RATTATA_NORMAL",
        data: { pokemonSettings: { type: "POKEMON_TYPE_NORMAL", form: "RATTATA_NORMAL" } },
      },
      {
        templateId: "V0019_POKEMON_RATTATA_ALOLA",
        form: "RATTATA_ALOLA",
        data: {
          pokemonSettings: {
            type: "POKEMON_TYPE_DARK",
            type2: "POKEMON_TYPE_NORMAL",
            form: "RATTATA_ALOLA",
            quickMoves: ["BITE_FAST"],
            cinematicMoves: ["CRUNCH"],
          },
          assetData: { fileNames: ["pm19.fALOLA.icon.png", "pm19.fALOLA.s.icon.png"] },
        },
      },
    ],
  },
  {
    templateId: "V0025_POKEMON_PIKACHU",
    pokemonId: "PIKACHU",
    dexNumber: 25,
    data: {
      pokemonSettings: { type: "POKEMON_TYPE_ELECTRIC" },
      formSettings: { forms: [{ form: "PIKACHU_FALL_2019", isCostume: true }] },
    },
    forms: [{ form: "PIKACHU_FALL_2019", data: { pokemonSettings: {} } }],
  },
  {
    templateId: "V0150_POKEMON_MEWTWO",
    pokemonId: "MEWTWO",
    dexNumber: 150,
    data: {
      pokemonSettings: { type: "POKEMON_TYPE_PSYCHIC", pokemonClass: "POKEMON_CLASS_LEGENDARY" },
    },
    forms: [],
  },
  // Not usable: skipped, not thrown.
  { pokemonId: "MISSINGNO" },
  null,
];

describe("parsePokemonList", () => {
  it("makes one entry per species and form, with names, types and flags", () => {
    expect(parsePokemonList(API_LIST)).toEqual([
      {
        id: "RATTATA",
        dex: 19,
        species: "RATTATA",
        name: "Rattata",
        form: null,
        types: ["NORMAL"],
        pokemonClass: null,
        costume: false,
        formOnly: false,
        icon: "pm19.icon.png",
        shinyIcon: "pm19.s.icon.png",
        stats: { attack: 103, defense: 70, stamina: 102 },
        fastMoves: ["TACKLE_FAST", "QUICK_ATTACK_FAST"],
        chargedMoves: ["DIG", "BODY_SLAM", "HYPER_FANG", "FRUSTRATION", "RETURN"],
        eliteMoves: ["HYPER_FANG", "FRUSTRATION", "RETURN"],
      },
      {
        id: "RATTATA_ALOLA",
        dex: 19,
        species: "RATTATA",
        name: "Rattata",
        form: "Alola",
        types: ["DARK", "NORMAL"],
        pokemonClass: null,
        costume: false,
        icon: "pm19.fALOLA.icon.png",
        shinyIcon: "pm19.fALOLA.s.icon.png",
        // Its own moves; the base stats come from the species when the form has none.
        stats: { attack: 103, defense: 70, stamina: 102 },
        fastMoves: ["BITE_FAST"],
        chargedMoves: ["CRUNCH"],
        eliteMoves: [],
      },
      expect.objectContaining({ id: "PIKACHU", form: null }),
      // A form without its own types uses the species' types.
      expect.objectContaining({
        id: "PIKACHU_FALL_2019",
        form: "Fall 2019",
        types: ["ELECTRIC"],
        costume: true,
      }),
      expect.objectContaining({
        id: "MEWTWO",
        pokemonClass: "LEGENDARY",
        stats: null,
        fastMoves: [],
      }),
    ]);
  });

  it("marks the forms the game data calls costumes, and lists them for the Costume box", () => {
    // Shaped like the game master: costumes are forms flagged in formSettings, next to forms
    // that aren't costumes (Libre) and the plain "_NORMAL" form.
    const pikachu = {
      pokemonId: "PIKACHU",
      dexNumber: 25,
      data: {
        pokemonSettings: { type: "POKEMON_TYPE_ELECTRIC" },
        formSettings: {
          forms: [
            { form: "PIKACHU_NORMAL" },
            { form: "PIKACHU_LIBRE" },
            { form: "PIKACHU_POP_STAR", isCostume: true },
            { form: "PIKACHU_GOFEST_2024_STIARA", isCostume: true },
          ],
        },
      },
      forms: [
        "PIKACHU_NORMAL",
        "PIKACHU_LIBRE",
        "PIKACHU_POP_STAR",
        "PIKACHU_GOFEST_2024_STIARA",
      ].map((form) => ({ form, data: { pokemonSettings: { form } } })),
    };
    const entries = parsePokemonList([pikachu]);
    expect(entries.map((e) => [e.id, e.form, e.costume])).toEqual([
      ["PIKACHU", null, false],
      ["PIKACHU_LIBRE", "Libre", false],
      ["PIKACHU_POP_STAR", "Pop Star", true],
      ["PIKACHU_GOFEST_2024_STIARA", "GO Fest 2024 Stiara", true],
    ]);
    expect(costumeChoices(entries, "PIKACHU").map((e) => e.id)).toEqual([
      "PIKACHU",
      "PIKACHU_POP_STAR",
      "PIKACHU_GOFEST_2024_STIARA",
    ]);
  });

  it("treats event-year forms as costumes and leaves legendaries' S forms out of search", () => {
    const species = (pokemonId: string, dexNumber: number, forms: string[]) => ({
      pokemonId,
      dexNumber,
      data: {
        pokemonSettings: { type: "POKEMON_TYPE_FIRE" },
        formSettings: { forms: [`${pokemonId}_NORMAL`, ...forms].map((form) => ({ form })) },
      },
      forms: forms.map((form) => ({ form, data: { pokemonSettings: { form } } })),
    });
    const entries = parsePokemonList([
      // Not flagged isCostume, but named after an event's year.
      species("CHARIZARD", 6, ["CHARIZARD_COPY_2019"]),
      species("PSYDUCK", 54, ["PSYDUCK_SWIM_2025"]),
      species("RAIKOU", 243, ["RAIKOU_S"]),
      species("UNOWN", 201, ["UNOWN_R", "UNOWN_S"]),
    ]);
    expect(entries.map((e) => [e.id, e.form, e.costume, !!e.unlisted])).toEqual([
      ["CHARIZARD", null, false, false],
      ["CHARIZARD_COPY_2019", "Clone", true, false],
      ["PSYDUCK", null, false, false],
      ["PSYDUCK_SWIM_2025", "Swim 2025", true, false],
      ["RAIKOU", null, false, false],
      ["RAIKOU_S", "S", false, true],
      ["UNOWN", null, false, false],
      ["UNOWN_R", "R", false, false],
      ["UNOWN_S", "S", false, false],
    ]);
    expect(costumeChoices(entries, "CHARIZARD").map((e) => e.id)).toEqual([
      "CHARIZARD",
      "CHARIZARD_COPY_2019",
    ]);
    const names = (q: string) => searchPokemon(entries, q).map((e) => e.id);
    expect(names("charizard")).toEqual(["CHARIZARD"]);
    expect(names("psyduck")).toEqual(["PSYDUCK"]);
    expect(names("raikou")).toEqual(["RAIKOU"]);
    expect(names("unown s")[0]).toBe("UNOWN_S");
  });

  it("leaves the number out of a costume's name when there's only one", () => {
    const names = (pokemonId: string, forms: string[]) =>
      parsePokemonList([
        {
          pokemonId,
          dexNumber: 1,
          data: { pokemonSettings: { type: "POKEMON_TYPE_NORMAL" } },
          forms: forms.map((form) => ({ form })),
        },
      ]).map((e) => [e.id, e.form]);
    expect(names("TANGROWTH", ["TANGROWTH_WINTER_2026_01"])).toEqual([
      ["TANGROWTH", null],
      ["TANGROWTH_WINTER_2026_01", "Winter 2026"],
    ]);
    // It stays where it tells two apart, numbered or not.
    expect(
      names("PIKACHU", [
        "PIKACHU_FLYING_01",
        "PIKACHU_FLYING_02",
        "PIKACHU_FALL_2026",
        "PIKACHU_FALL_2026_01",
        "PIKACHU_GOTOUR_2026_A",
        "PIKACHU_GOTOUR_2026_A_02",
      ]).map(([, name]) => name),
    ).toEqual([
      null,
      "Flying 1",
      "Flying 2",
      "Fall 2026",
      "Fall 2026 1",
      "GO Tour 2026 A",
      "GO Tour 2026 A 2",
    ]);
    // Spinda's patterns are numbered from 00, and stay "Pattern 2" even alone.
    expect(names("SPINDA", ["SPINDA_01"])[1]).toEqual(["SPINDA_01", "Pattern 2"]);
  });

  it("marks plain entries the game only has in their forms", () => {
    const species = (pokemonId: string, dexNumber: number, forms: object[]) => ({
      pokemonId,
      dexNumber,
      data: { pokemonSettings: { type: "POKEMON_TYPE_BUG" }, formSettings: { forms } },
      forms: [],
    });
    const plain = parsePokemonList([
      // Only patterns, no "_NORMAL" form: plain Vivillon isn't in the game.
      species("VIVILLON", 666, [{ form: "VIVILLON_MEADOW" }, { form: "VIVILLON_ARCHIPELAGO" }]),
      // A "_NORMAL" form, or only costumes, or no forms at all: the plain one is real.
      species("RAICHU", 26, [{ form: "RAICHU_NORMAL" }, { form: "RAICHU_ALOLA" }]),
      species("CATERPIE", 10, [{ form: "CATERPIE_GOFEST_2026", isCostume: true }]),
      species("RATTATA", 19, []),
    ]);
    expect(plain.map((e) => [e.id, e.formOnly])).toEqual([
      ["VIVILLON", true],
      ["RAICHU", false],
      ["CATERPIE", false],
      ["RATTATA", false],
    ]);
  });

  it("adds the moves a form only gets by changing form", () => {
    const settings = (form: string, cinematicMoves: string[], formChange?: object[]) => ({
      form,
      data: {
        pokemonSettings: {
          type: "POKEMON_TYPE_FAIRY",
          form,
          quickMoves: ["METAL_CLAW_FAST"],
          cinematicMoves,
          formChange,
        },
      },
    });
    const swap = (to: string, from: string | null, into: string) => ({
      availableForm: [to],
      moveReassignment: {
        cinematicMoves: [{ ...(from ? { existingMoves: [from] } : {}), replacementMoves: [into] }],
      },
    });
    const list = [
      // Zacian: each form names its own swap.
      {
        pokemonId: "ZACIAN",
        dexNumber: 888,
        ...settings(
          "ZACIAN_HERO",
          ["IRON_HEAD"],
          [swap("ZACIAN_CROWNED_SWORD", "IRON_HEAD", "BEHEMOTH_BLADE")],
        ),
        forms: [
          settings(
            "ZACIAN_CROWNED_SWORD",
            ["PLAY_ROUGH"],
            [swap("ZACIAN_HERO", "BEHEMOTH_BLADE", "IRON_HEAD")],
          ),
        ],
      },
      // Necrozma: only the base form has rules; the fused form gets the move.
      {
        pokemonId: "NECROZMA",
        dexNumber: 800,
        ...settings("NECROZMA", ["PSYCHIC"], [swap("NECROZMA_DUSK_MANE", null, "SUNSTEEL_STRIKE")]),
        forms: [settings("NECROZMA_DUSK_MANE", ["PSYCHIC"])],
      },
    ];
    const charged = Object.fromEntries(parsePokemonList(list).map((p) => [p.id, p.chargedMoves]));
    expect(charged.ZACIAN).toEqual(["IRON_HEAD"]);
    expect(charged.ZACIAN_CROWNED_SWORD).toEqual(["PLAY_ROUGH", "BEHEMOTH_BLADE"]);
    expect(charged.NECROZMA).toEqual(["PSYCHIC"]);
    expect(charged.NECROZMA_DUSK_MANE).toEqual(["PSYCHIC", "SUNSTEEL_STRIKE"]);
  });

  it("names moves the game data lists by number", () => {
    const [zeraora] = parsePokemonList([
      {
        pokemonId: "ZERAORA",
        dexNumber: 807,
        data: {
          pokemonSettings: {
            type: "POKEMON_TYPE_ELECTRIC",
            quickMoves: ["SPARK_FAST"],
            // 497 is Plasma Fists; 99999 is a number the game data doesn't name.
            cinematicMoves: ["WILD_CHARGE", 497, 99999],
          },
        },
      },
    ]);
    expect(zeraora!.chargedMoves).toEqual(["WILD_CHARGE", "PLASMA_FISTS"]);
  });

  it("counts moves no TM teaches as elite (Rayquaza's Dragon Ascent)", () => {
    const [rayquaza] = parsePokemonList([
      {
        pokemonId: "RAYQUAZA",
        dexNumber: 384,
        data: {
          pokemonSettings: {
            type: "POKEMON_TYPE_DRAGON",
            quickMoves: ["AIR_SLASH_FAST"],
            cinematicMoves: ["OUTRAGE"],
            eliteCinematicMove: ["HURRICANE"],
            nonTmCinematicMoves: ["DRAGON_ASCENT"],
          },
        },
      },
    ]);
    expect(rayquaza!.chargedMoves).toEqual(["OUTRAGE", "HURRICANE", "DRAGON_ASCENT"]);
    expect(rayquaza!.eliteMoves).toEqual(["HURRICANE", "DRAGON_ASCENT"]);
  });

  it("gives Keldeo Resolute Secret Sword as an elite move", () => {
    const keldeo = (form: string) => ({
      form,
      data: {
        pokemonSettings: {
          type: "POKEMON_TYPE_WATER",
          form,
          quickMoves: ["LOW_KICK_FAST"],
          cinematicMoves: ["SACRED_SWORD"],
        },
      },
    });
    const entries = parsePokemonList([
      {
        pokemonId: "KELDEO",
        dexNumber: 647,
        ...keldeo("KELDEO"),
        forms: [keldeo("KELDEO_ORDINARY"), keldeo("KELDEO_RESOLUTE")],
      },
    ]);
    const byId = Object.fromEntries(entries.map((p) => [p.id, p]));
    expect(byId.KELDEO_RESOLUTE!.chargedMoves).toEqual(["SACRED_SWORD", "SECRET_SWORD"]);
    expect(byId.KELDEO_RESOLUTE!.eliteMoves).toEqual(["SECRET_SWORD"]);
    expect(byId.KELDEO_ORDINARY!.chargedMoves).toEqual(["SACRED_SWORD"]);
  });

  it("gives Dialga and Palkia Origin their signature moves as elite moves", () => {
    const form = (form: string, charged: string) => ({
      form,
      data: {
        pokemonSettings: {
          type: "POKEMON_TYPE_DRAGON",
          form,
          quickMoves: ["DRAGON_BREATH_FAST"],
          cinematicMoves: [charged],
        },
      },
    });
    const entries = parsePokemonList(
      [
        ["DIALGA", 483, "IRON_HEAD"],
        ["PALKIA", 484, "AQUA_TAIL"],
      ].map(([species, dex, charged]) => ({
        pokemonId: species,
        dexNumber: dex,
        ...form(String(species), String(charged)),
        forms: [form(`${species}_ORIGIN`, String(charged))],
      })),
    );
    const byId = Object.fromEntries(entries.map((p) => [p.id, p]));
    expect(byId.DIALGA_ORIGIN!.chargedMoves).toEqual(["IRON_HEAD", "ROAR_OF_TIME"]);
    expect(byId.DIALGA_ORIGIN!.eliteMoves).toEqual(["ROAR_OF_TIME"]);
    expect(byId.PALKIA_ORIGIN!.chargedMoves).toEqual(["AQUA_TAIL", "SPACIAL_REND"]);
    expect(byId.PALKIA_ORIGIN!.eliteMoves).toEqual(["SPACIAL_REND"]);
    expect(byId.DIALGA!.chargedMoves).toEqual(["IRON_HEAD"]);
    expect(byId.PALKIA!.chargedMoves).toEqual(["AQUA_TAIL"]);
  });

  it("gives Kingambit Kowtow Cleave as an elite move", () => {
    const [kingambit] = parsePokemonList([
      {
        pokemonId: "KINGAMBIT",
        dexNumber: 983,
        data: {
          pokemonSettings: {
            type: "POKEMON_TYPE_DARK",
            type2: "POKEMON_TYPE_STEEL",
            quickMoves: ["SNARL_FAST"],
            cinematicMoves: ["IRON_HEAD"],
          },
        },
      },
    ]);
    expect(kingambit!.chargedMoves).toEqual(["IRON_HEAD", "KOWTOW_CLEAVE"]);
    expect(kingambit!.eliteMoves).toEqual(["KOWTOW_CLEAVE"]);
  });

  it("gives Darkrai Foul Play as a regular move", () => {
    const [darkrai] = parsePokemonList([
      {
        pokemonId: "DARKRAI",
        dexNumber: 491,
        data: {
          pokemonSettings: {
            type: "POKEMON_TYPE_DARK",
            quickMoves: ["SNARL_FAST"],
            cinematicMoves: ["DARK_PULSE"],
            eliteCinematicMove: ["SLUDGE_BOMB"],
          },
        },
      },
    ]);
    expect(darkrai!.chargedMoves).toEqual(["DARK_PULSE", "SLUDGE_BOMB", "FOUL_PLAY"]);
    expect(darkrai!.eliteMoves).toEqual(["SLUDGE_BOMB"]);
  });

  it("refuses something that isn't a list", () => {
    expect(() => parsePokemonList({ error: "Missing or invalid API key" })).toThrow();
  });
});

describe("pokemonIndex", () => {
  function fakeApi(answer: () => Response) {
    const fetchMock = vi.fn(async () => answer());
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  beforeEach(() => {
    vi.stubEnv("POKEMON_API_KEY", "test-key");
    vi.stubEnv("POKEMON_API_URL", "https://pokemon.example");
  });

  /** Collects the work pokemonIndex leaves for after the response, so a test can run it. */
  function later() {
    const tasks: (() => Promise<void>)[] = [];
    return {
      runLater: (task: () => Promise<void>) => void tasks.push(task),
      tasks,
      runAll: () => Promise.all(tasks.splice(0).map((t) => t())),
    };
  }

  const ids = async (after: ReturnType<typeof later>) =>
    (await pokemonIndex(after.runLater)).map((p) => p.id);
  const savedCopy = () => PokemonCacheModel.findById(CACHE_ID).lean();
  const ageOf = (saved: { fetchedAt: Date }) => Date.now() - saved.fetchedAt.getTime();

  /** Saves a copy with only Rattata, made `ago` ms ago. */
  const save = (ago: number, extra: { hash?: string; etag?: string } = {}) =>
    PokemonCacheModel.create({
      _id: CACHE_ID,
      fetchedAt: new Date(Date.now() - ago),
      entries: parsePokemonList(API_LIST).slice(0, 1),
      ...extra,
    });
  const saveOldCopy = (extra?: { hash?: string; etag?: string }) => save(SAVED_TTL_MS + 1, extra);

  it("answers with the snapshot when nothing is saved, and fetches the list afterwards", async () => {
    const api = fakeApi(() => Response.json(API_LIST, { headers: { etag: 'W/"one"' } }));
    const after = later();
    const [a, b] = await Promise.all([pokemonIndex(after.runLater), pokemonIndex(after.runLater)]);
    expect(a.map((p) => p.id)).toEqual(["SNAPSHOT_MON"]);
    expect(b).toBe(a);
    // Nobody waited for the API: it's only called once the response is done, and only once.
    expect(api).not.toHaveBeenCalled();
    expect(after.tasks).toHaveLength(1);

    await after.runAll();
    expect(api).toHaveBeenCalledTimes(1);
    const [url, init] = api.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://pokemon.example/pokemon?full=true");
    expect(init.headers).toMatchObject({ "X-API-Key": "test-key" });
    expect(init.headers).not.toHaveProperty("If-None-Match");
    expect(await ids(after)).toEqual([
      "RATTATA",
      "RATTATA_ALOLA",
      "PIKACHU",
      "PIKACHU_FALL_2019",
      "MEWTWO",
    ]);
    expect(await savedCopy()).toMatchObject({
      etag: 'W/"one"',
      hash: listHash(parsePokemonList(API_LIST)),
    });

    // Another instance reads the saved list instead of the snapshot, without calling the API.
    resetPokemonMemory();
    expect(await ids(after)).toHaveLength(5);
    expect(after.tasks).toHaveLength(0);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("uses the saved copy for an hour, without calling the API", async () => {
    await save(SAVED_TTL_MS - 60_000);
    const api = fakeApi(() => Response.json(API_LIST));
    const after = later();
    expect(await ids(after)).toEqual(["RATTATA"]);
    expect(after.tasks).toHaveLength(0);
    expect(api).not.toHaveBeenCalled();
  });

  it("uses its own snapshot when the saved copy is the same list", async () => {
    // The saved list isn't read: it would say Rattata.
    await save(0, { hash: "snapshot-hash" });
    expect(await ids(later())).toEqual(["SNAPSHOT_MON"]);
  });

  it("answers with an old copy straight away and refreshes it after the response", async () => {
    await saveOldCopy();
    const api = fakeApi(() => Response.json(API_LIST));
    const after = later();
    expect(await ids(after)).toEqual(["RATTATA"]);
    expect(api).not.toHaveBeenCalled();
    expect(after.tasks).toHaveLength(1);

    await after.runAll();
    expect(api).toHaveBeenCalledTimes(1);
    expect(await ids(after)).toHaveLength(5);
    const saved = await savedCopy();
    expect(saved!.entries).toHaveLength(5);
    expect(ageOf(saved!)).toBeLessThan(60_000);
    expect(after.tasks).toHaveLength(0);
  });

  it("asks whether there's a newer list, and keeps the one it has when there isn't", async () => {
    await saveOldCopy({ hash: "rattata", etag: 'W/"one"' });
    const api = fakeApi(() => new Response(null, { status: 304 }));
    const after = later();
    expect(await ids(after)).toEqual(["RATTATA"]);
    await after.runAll();
    const [, init] = api.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ "If-None-Match": 'W/"one"' });

    const saved = await savedCopy();
    expect(saved).toMatchObject({ hash: "rattata", etag: 'W/"one"' });
    expect(saved!.entries).toHaveLength(1);
    expect(ageOf(saved!)).toBeLessThan(60_000);
    // Asked: nobody asks again for an hour, on this instance or another.
    vi.useFakeTimers({ now: Date.now() + OLD_MEMORY_MS + 1, toFake: ["Date"] });
    expect(await ids(after)).toEqual(["RATTATA"]);
    resetPokemonMemory();
    expect(await ids(after)).toEqual(["RATTATA"]);
    expect(after.tasks).toHaveLength(0);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("doesn't save the same list again when the API sends it anyway", async () => {
    // One Pokémon under the full list's hash, to see that it isn't written over.
    await saveOldCopy({ hash: listHash(parsePokemonList(API_LIST)) });
    fakeApi(() => Response.json(API_LIST, { headers: { etag: 'W/"two"' } }));
    const after = later();
    await ids(after);
    await after.runAll();
    const saved = await savedCopy();
    expect(saved!.entries).toHaveLength(1);
    expect(saved!.etag).toBe('W/"two"');
    expect(ageOf(saved!)).toBeLessThan(60_000);
  });

  it.each([
    ["the snapshot", "SNAPSHOT_MON", async () => {}],
    ["an old copy", "RATTATA", async () => void (await saveOldCopy())],
  ])("keeps using %s while the API is down, and tries again later", async (_, id, prepare) => {
    await prepare();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    fakeApi(() => new Response("asleep", { status: 503 }));
    const after = later();
    expect(await ids(after)).toEqual([id]);
    await after.runAll();
    expect(quiet).toHaveBeenCalled();
    expect(await ids(after)).toEqual([id]);
    expect(after.tasks).toHaveLength(0);

    vi.useFakeTimers({ now: Date.now() + OLD_MEMORY_MS + 1, toFake: ["Date"] });
    fakeApi(() => Response.json(API_LIST));
    expect(await ids(after)).toEqual([id]);
    await after.runAll();
    expect(await ids(after)).toHaveLength(5);
  });

  it("refreshes in the background by itself when not given a way to run work later", async () => {
    await saveOldCopy();
    const api = fakeApi(() => Response.json(API_LIST));
    expect(await pokemonIndex()).toHaveLength(1);
    await vi.waitFor(async () => {
      expect(api).toHaveBeenCalledTimes(1);
      expect((await savedCopy())!.entries).toHaveLength(5);
      expect(await pokemonIndex()).toHaveLength(5);
    });
  });

  it("uses the built-in sample without a key, but never in production", async () => {
    vi.stubEnv("POKEMON_API_KEY", "");
    const api = fakeApi(() => Response.json(API_LIST));
    expect((await pokemonIndex()).some((p) => p.id === "UNOWN_QUESTION_MARK")).toBe(true);
    expect(api).not.toHaveBeenCalled();

    resetPokemonMemory();
    vi.stubEnv("NODE_ENV", "production");
    await expect(pokemonIndex()).rejects.toThrow("POKEMON_API_KEY");
  });
});

describe("GraphQL", () => {
  const run = async (
    source: string,
    variableValues?: Record<string, unknown>,
    as: string | null = userId,
  ) =>
    (await graphql({
      schema,
      source,
      variableValues,
      contextValue: createContext(as),
    })) as ExecutionResult<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

  beforeEach(() => vi.stubEnv("POKEMON_API_KEY", ""));

  it("searches, looks up one Pokémon and lists a species' forms", async () => {
    const search = await run(
      `query ($q: String!, $type: PokemonType) { pokemonSearch(query: $q, type: $type, limit: 3) { id name form types legendary mythical ultraBeast costume imageUrl shinyImageUrl } }`,
      { q: "mew" },
    );
    expect(search.data!.pokemonSearch).toEqual([
      {
        id: "MEW",
        name: "Mew",
        form: null,
        types: ["PSYCHIC"],
        legendary: false,
        mythical: true,
        ultraBeast: false,
        costume: false,
        imageUrl:
          "https://res.cloudinary.com/dqhd5slcy/image/upload/e_trim/c_fit,w_96,h_96,f_auto,q_auto/Pokemon/pm151.icon.png",
        shinyImageUrl:
          "https://res.cloudinary.com/dqhd5slcy/image/upload/e_trim/c_fit,w_96,h_96,f_auto,q_auto/Pokemon/pm151.s.icon.png",
      },
      expect.objectContaining({ id: "MEWTWO", legendary: true }),
    ]);
    const fire = await run(`{ pokemonSearch(query: "", type: FIRE) { id } }`);
    expect(fire.data!.pokemonSearch.map((p: { id: string }) => p.id)).toEqual([
      "CHARMANDER",
      "CHARIZARD",
      "HO_OH",
      "CHANDELURE",
    ]);

    const one = await run(
      `{ pokemon(id: "RAICHU_ALOLA") { name form types } missing: pokemon(id: "NOPE") { id } }`,
    );
    expect(one.data).toEqual({
      pokemon: { name: "Raichu", form: "Alola", types: ["ELECTRIC", "PSYCHIC"] },
      missing: null,
    });

    // Costumes aren't searched for: the Costume box lists them.
    const pikachu = await run(`{ pokemonSearch(query: "pikachu") { id } }`);
    expect(pikachu.data!.pokemonSearch).toEqual([{ id: "PIKACHU" }]);
    const costumes = await run(
      `{ pikachu: pokemonCostumes(species: "pikachu") { id form costume } raichu: pokemonCostumes(species: "RAICHU") { id } }`,
    );
    expect(costumes.data).toEqual({
      pikachu: [
        { id: "PIKACHU", form: null, costume: false },
        { id: "PIKACHU_FALL_2019", form: "Fall 2019", costume: true },
        { id: "PIKACHU_POP_STAR", form: "Pop Star", costume: true },
      ],
      raichu: [],
    });

    const unown = await run(`{ pokemonForms(species: "unown") { form } }`);
    expect(unown.data!.pokemonForms).toHaveLength(29);
    expect(unown.data!.pokemonForms.at(-1)).toEqual({ form: "?" });
  });

  it("needs a signed-in user, and checks the search", async () => {
    const anon = await run(`{ pokemonSearch(query: "mew") { id } }`, undefined, null);
    expect(anon.errors![0].extensions?.code).toBe("UNAUTHENTICATED");
    const tooMany = await run(`{ pokemonSearch(query: "mew", limit: 500) { id } }`);
    expect(tooMany.errors![0].extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("explains when the Pokémon data can't be loaded", async () => {
    vi.stubEnv("NODE_ENV", "production"); // without a key
    const result = await run(`{ pokemonSearch(query: "mew") { id } }`);
    expect(result.errors![0].extensions?.code).toBe("POKEMON_DATA_UNAVAILABLE");
    expect(result.errors![0].message).toBe(
      "Pokémon data isn't available right now. Try again in a minute.",
    );
  });

  it("lists a Pokémon's moves (elite ones marked) and base stats", async () => {
    const result = await run(
      `{ pokemon(id: "CHARIZARD") { baseAttack baseDefense baseStamina
        fastMoves { moveId name elite } chargedMoves { moveId name elite } } }`,
    );
    const charizard = result.data!.pokemon;
    expect(charizard).toMatchObject({ baseAttack: 223, baseDefense: 173, baseStamina: 186 });
    expect(charizard.fastMoves).toContainEqual({
      moveId: "FIRE_SPIN_FAST",
      name: "Fire Spin",
      elite: false,
    });
    expect(charizard.fastMoves).toContainEqual({
      moveId: "DRAGON_BREATH_FAST",
      name: "Dragon Breath",
      elite: true,
    });
    expect(charizard.chargedMoves).toContainEqual({
      moveId: "BLAST_BURN",
      name: "Blast Burn",
      elite: true,
    });
    expect(charizard.chargedMoves).toContainEqual({
      moveId: "FRUSTRATION",
      name: "Frustration",
      elite: true,
    });
  });
});
