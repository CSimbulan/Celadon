import { graphql, type ExecutionResult } from "graphql";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PokemonEntry } from "../src/lib/pokemon";
import { RAIDED_LIMIT } from "../src/lib/raids";
import { connectDb } from "../src/server/db/connect";
import {
  GoAccountModel,
  RaidBossCacheModel,
  RaidedBossModel,
  UserModel,
} from "../src/server/db/models";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";
import { withPictures } from "../src/server/pokemon/pictures";
import { SAMPLE_POKEMON } from "../src/server/pokemon/sample";
import {
  RAID_CACHE_ID,
  RaidDataUnavailable,
  raidFeed,
  RAIDS_MEMORY_MS,
  RAIDS_OLD_MEMORY_MS,
  resetRaidMemory,
} from "../src/server/raids";
import {
  bossByKey,
  currentBosses,
  currentKey,
  pokemonLookup,
  raidKindsOf,
} from "../src/server/raids/bosses";
import { parseRaidFeed } from "../src/server/raids/parse";

// The Rising Star Tracker: reading pokemon-go-api's raid bosses, keeping them so nobody waits for
// it to wake up, and checking bosses through Celadon's API. pokemon-go-api itself is never called.

let mongo: MongoMemoryServer;
let ann: string;
let bob: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri("celadon-raids-test"));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await mongoose.connection.db!.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  ann = (await UserModel.create({ email: "ann@example.com", name: "Ann" }))._id.toString();
  bob = (await UserModel.create({ email: "bob@example.com", name: "Bob" }))._id.toString();
  resetRaidMemory();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  resetRaidMemory();
});

const entry = (name: string, tier: string, picture: string) => ({
  name,
  tier,
  canBeShiny: true,
  types: [{ name: "rock", image: "https://leekduck.com/assets/img/types/rock.png" }],
  image: `https://cdn.leekduck.com/assets/img/pokemon_icons/${picture}.icon.png`,
});

const lookup = pokemonLookup(withPictures(SAMPLE_POKEMON));

describe("reading the feed", () => {
  it("works out each boss's kind and form", () => {
    const read = (name: string, tier: string, picture: string) => {
      const [boss] = parseRaidFeed([entry(name, tier, picture)]);
      return [boss!.tier, boss!.kind, boss!.dex, boss!.form, boss!.picture];
    };
    expect(read("Onix", "3-Star Raids", "pm95")).toEqual(["3-Star", "NORMAL", 95, null, "pm95"]);
    expect(read("Shadow Onix", "3-Star Raids", "pm95")).toEqual([
      "3-Star",
      "SHADOW",
      95,
      null,
      "pm95",
    ]);
    expect(read("Alolan Golem", "3-Star Raids", "pm76.fALOLA")).toEqual([
      "3-Star",
      "NORMAL",
      76,
      "ALOLA",
      "pm76.fALOLA",
    ]);
    expect(read("Mega Skarmory", "Mega Raids", "pm227.fMEGA").slice(1)).toEqual([
      "MEGA",
      227,
      null,
      "pm227",
    ]);
    // A Mega whose picture is the plain one is still a Mega.
    expect(read("Mega Charizard Y", "Mega Raids", "pm6")[1]).toBe("MEGA_Y");
    expect(read("Primal Groudon", "Mega Raids", "pm383.fPRIMAL")[1]).toBe("PRIMAL");
    expect(read("Kyurem", "5-Star Raids", "pm646.fNORMAL").slice(3)).toEqual([null, "pm646"]);
    expect(read("Party Pikachu", "1-Star Raids", "pm25.cHOLIDAY_2016").slice(3)).toEqual([
      "HOLIDAY_2016",
      "pm25.cHOLIDAY_2016",
    ]);
    // Meganium isn't a Mega.
    expect(read("Meganium", "3-Star Raids", "pm154")[1]).toBe("NORMAL");
  });

  it("leaves out entries it can't read, and refuses anything that isn't a list", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const good = entry("Onix", "3-Star Raids", "pm95");
    const bad = [null, {}, { ...good, name: "" }, { ...good, image: "https://x.test/onix.png" }];
    expect(parseRaidFeed([...bad, good]).map((b) => b.name)).toEqual(["Onix"]);
    expect(warn).toHaveBeenCalledOnce();
    expect(() => parseRaidFeed({ error: "moved" })).toThrow();
  });
});

describe("which Pokémon a boss is", () => {
  const boss = (name: string, tier: string, picture: string) =>
    currentBosses(lookup, parseRaidFeed([entry(name, tier, picture)]))[0]!.boss;

  it("finds the Pokémon, its form and its kind", () => {
    expect(boss("Alolan Raichu", "3-Star Raids", "pm26.fALOLA")).toMatchObject({
      key: "RAICHU_ALOLA",
      name: "Raichu (Alola)",
      dex: 26,
    });
    expect(boss("Shadow Mewtwo", "5-Star Raids", "pm150")).toMatchObject({
      key: "MEWTWO|SHADOW",
      name: "Shadow Mewtwo",
    });
    const megaX = boss("Mega Charizard X", "Mega Raids", "pm6.fMEGA_X");
    const megaY = boss("Mega Charizard Y", "Mega Raids", "pm6.fMEGA_Y");
    expect([megaX.key, megaY.key]).toEqual(["CHARIZARD|MEGA_X", "CHARIZARD|MEGA_Y"]);
    expect(megaX.imageUrl).toContain("pm6.fMEGA_X.icon.png");
    expect(megaY.imageUrl).toContain("pm6.fMEGA_Y.icon.png");
  });

  it("keeps a Pokémon or form it doesn't have apart, under the feed's name", () => {
    expect(boss("Bronzor", "1-Star Raids", "pm436")).toMatchObject({
      key: "pm436",
      name: "Bronzor",
      dex: 436,
    });
    // Never plain Lapras.
    expect(boss("Galarian Lapras", "3-Star Raids", "pm131.fGALARIAN")).toMatchObject({
      key: "pm131.fGALARIAN",
      name: "Galarian Lapras",
    });
    // A costume in its first raids: its own picture if that's uploaded, else the plain one.
    const tangrowth = boss("Festive Tangrowth", "3-Star Raids", "pm465.fWINTER_2026_01");
    expect(tangrowth.key).toBe("pm465.fWINTER_2026_01");
    expect(tangrowth.imageUrl).toContain("pm465.fWINTER_2026_01.icon.png");
    const lapras = boss("Festive Lapras", "3-Star Raids", "pm131.cHOLIDAY_2099");
    expect(lapras).toMatchObject({ key: "pm131.cHOLIDAY_2099", name: "Festive Lapras" });
    expect(lapras.imageUrl).toContain("pm131.icon.png");
    expect(boss("Newmon", "1-Star Raids", "pm9999").imageUrl).toBeNull();
  });

  it("reads a key from before the list had the Pokémon as that Pokémon", () => {
    const bronzor: PokemonEntry = {
      ...SAMPLE_POKEMON[0]!,
      id: "BRONZOR",
      species: "BRONZOR",
      name: "Bronzor",
      dex: 436,
    };
    const later = pokemonLookup([...SAMPLE_POKEMON, bronzor]);
    expect(currentKey(lookup, "pm436|SHADOW")).toBe("pm436|SHADOW");
    expect(currentKey(later, "pm436|SHADOW")).toBe("BRONZOR|SHADOW");
    expect(bossByKey(later, "pm436|SHADOW", "Shadow Bronzor")?.name).toBe("Shadow Bronzor");
    expect(currentKey(later, "LAPRAS")).toBe("LAPRAS");
  });

  it("knows a costume LeekDuck.com names another way", () => {
    const wooloo: PokemonEntry = {
      ...SAMPLE_POKEMON[0]!,
      id: "WOOLOO_WINTER_2024",
      species: "WOOLOO",
      name: "Wooloo",
      form: "Winter 2024",
      dex: 831,
      costume: true,
    };
    const list = pokemonLookup([...SAMPLE_POKEMON, wooloo]);
    const feed = [entry("Festive Wooloo", "1-Star Raids", "pm831.cHOLIDAY_2024")];
    expect(currentBosses(list, parseRaidFeed(feed))[0]!.boss).toMatchObject({
      key: "WOOLOO_WINTER_2024",
      name: "Wooloo (Winter 2024)",
    });
    // Checked before Celadon knew that.
    expect(currentKey(list, "pm831.cHOLIDAY_2024")).toBe("WOOLOO_WINTER_2024");
  });

  it("lists a boss the feed has twice once", () => {
    const twice = [
      entry("Lapras", "3-Star Raids", "pm131"),
      entry("Lapras", "5-Star Raids", "pm131"),
    ];
    expect(currentBosses(lookup, parseRaidFeed(twice))).toHaveLength(1);
  });

  it("knows which kinds each Pokémon can be", () => {
    const kinds = (id: string) => raidKindsOf(lookup.byId.get(id)!);
    expect(kinds("LAPRAS")).toEqual(["NORMAL", "SHADOW"]);
    expect(kinds("CHARIZARD")).toEqual(["NORMAL", "SHADOW", "MEGA_X", "MEGA_Y"]);
    expect(kinds("GROUDON")).toEqual(["NORMAL", "SHADOW", "PRIMAL"]);
    expect(kinds("CHANDELURE")).toEqual(["NORMAL", "SHADOW", "MEGA"]);
    expect(kinds("RAICHU_ALOLA")).toEqual(["NORMAL", "SHADOW"]);
    expect(kinds("PIKACHU_POP_STAR")).toEqual(["NORMAL"]);
  });
});

describe("asking the API", () => {
  const answer = (...names: string[]) =>
    Response.json(names.map((n) => entry(n, "3-Star Raids", "pm95")));

  /** Uses the real path, with fetch replaced. */
  function stubApi(respond: () => Response | Promise<Response>) {
    vi.stubEnv("POKEMON_API_KEY", "test-key");
    vi.stubEnv("POKEMON_API_URL", "https://pokemon.example/");
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
      respond(),
    );
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  /** Only the clock: MongoDB's own timers keep running. */
  function setClock(time: string) {
    vi.useFakeTimers({ now: new Date(`2026-12-22T${time}Z`), toFake: ["Date"] });
  }

  /** Holds what would run after the response, like Next's after(). */
  function later() {
    const tasks: (() => Promise<void>)[] = [];
    return {
      runLater: (task: () => Promise<void>) => void tasks.push(task),
      count: () => tasks.length,
      run: async () => {
        for (const task of tasks.splice(0)) await task();
      },
    };
  }

  const read = async (runLater?: (task: () => Promise<void>) => void) => {
    const feed = await raidFeed(runLater);
    return [feed.bosses.map((b) => b.name).join(), feed.refreshing];
  };

  it("asks with the key and time zone, then keeps the answer until the hour ends", async () => {
    setClock("14:20:00");
    const fetch = stubApi(() => answer("Onix"));
    expect(await Promise.all([read(), read()])).toEqual([
      ["Onix", false],
      ["Onix", false],
    ]);
    expect(await read()).toEqual(["Onix", false]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://pokemon.example/raids?timezone=America%2FNew_York");
    expect(init.headers).toMatchObject({ "X-API-Key": "test-key" });

    // Another server (nothing in memory), just before the hour ends.
    resetRaidMemory();
    setClock("14:59:59");
    expect(await read()).toEqual(["Onix", false]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shows the older copy at once when the hour has ended, and the new one when it's in", async () => {
    setClock("14:55:00");
    const fetch = stubApi(() => answer("Onix"));
    await read();

    // Memory would last 10 minutes, but not past the hour.
    expect(RAIDS_MEMORY_MS).toBeGreaterThan(5 * 60_000);
    setClock("15:00:00");
    fetch.mockImplementation(async () => answer("Magneton"));
    const after = later();
    expect(await read(after.runLater)).toEqual(["Onix", true]);
    expect(await read(after.runLater)).toEqual(["Onix", true]);
    expect(after.count()).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    await after.run();
    expect(await read(after.runLater)).toEqual(["Magneton", false]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("finds the copy another server has fetched meanwhile", async () => {
    setClock("14:55:00");
    stubApi(() => answer("Onix"));
    await read();
    setClock("15:00:00");
    const after = later();
    expect(await read(after.runLater)).toEqual(["Onix", true]);
    await RaidBossCacheModel.updateOne(
      { _id: RAID_CACHE_ID },
      {
        $set: {
          bosses: parseRaidFeed([entry("Magneton", "3-Star Raids", "pm82")]),
          fetchedAt: new Date(),
        },
      },
    );
    vi.setSystemTime(Date.now() + RAIDS_OLD_MEMORY_MS + 1);
    expect(await read(after.runLater)).toEqual(["Magneton", false]);
  });

  it.each([
    ["an error", () => new Response("no", { status: 503 })],
    ["an empty list", () => Response.json([])],
    ["something else", () => Response.json({ moved: true })],
    ["nothing at all", () => Promise.reject(new Error("offline"))],
  ])("keeps the older copy after %s, and tries again", async (_what, broken) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    setClock("14:20:00");
    const fetch = stubApi(() => answer("Onix"));
    await read();

    setClock("16:00:00");
    fetch.mockImplementation(async () => broken());
    const after = later();
    expect(await read(after.runLater)).toEqual(["Onix", true]);
    await after.run();
    expect(await read(after.runLater)).toEqual(["Onix", true]);
    expect((await raidFeed(after.runLater)).fetchedAt).toEqual(new Date("2026-12-22T14:20:00Z"));
    expect(fetch).toHaveBeenCalledTimes(2);

    vi.setSystemTime(Date.now() + RAIDS_OLD_MEMORY_MS + 1);
    fetch.mockImplementation(async () => answer("Magneton"));
    await read(after.runLater);
    await after.run();
    expect(await read(after.runLater)).toEqual(["Magneton", false]);
  });

  it("says so when nothing is saved and the API can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = stubApi(() => new Response("no", { status: 404 }));
    await expect(raidFeed()).rejects.toBeInstanceOf(RaidDataUnavailable);
    expect(await RaidBossCacheModel.countDocuments()).toBe(0);
    // It isn't put off: the next visit tries again.
    fetch.mockImplementation(async () => answer("Onix"));
    expect(await read()).toEqual(["Onix", false]);
  });

  it("uses the sample without a key, but never in production", async () => {
    const fetch = stubApi(() => answer("Onix"));
    vi.stubEnv("POKEMON_API_KEY", " ");
    expect((await raidFeed()).bosses.length).toBeGreaterThan(5);
    vi.stubEnv("NODE_ENV", "production");
    await expect(raidFeed()).rejects.toBeInstanceOf(RaidDataUnavailable);
    expect(fetch).not.toHaveBeenCalled();
  });
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;
const exec = async (userId: string | null, source: string, variableValues?: object) =>
  (await graphql({
    schema,
    source,
    variableValues: variableValues as Record<string, unknown>,
    contextValue: createContext(userId),
  })) as ExecutionResult<Data>;
async function run(userId: string | null, source: string, variableValues?: object) {
  const result = await exec(userId, source, variableValues);
  if (result.errors?.length) throw result.errors[0];
  return result.data!;
}
async function errorCode(userId: string | null, source: string, variableValues?: object) {
  const result = await exec(userId, source, variableValues);
  return result.errors?.[0]?.extensions?.code;
}

describe("checking bosses", () => {
  const SET = `mutation ($id: ID!, $key: ID!, $raided: Boolean!) {
    setRaided(accountId: $id, key: $key, raided: $raided) {
      account { id raidedBosses { key name kind dex } } boss { key name } } }`;
  const set = async (id: string, key: string, raided = true, userId = ann) =>
    (await run(userId, SET, { id, key, raided })).setRaided;
  const keysOf = (payload: Data) => payload.account.raidedBosses.map((b: Data) => b.key);
  const addAccount = async (userId: string, name: string) =>
    (
      await run(
        userId,
        `mutation ($name: String!) { createAccount(input: { name: $name }) { accounts { id name } } }`,
        { name },
      )
    ).createAccount.accounts.find((a: Data) => a.name === name).id as string;

  it("gives the current bosses", async () => {
    const { raidBosses } = await run(
      ann,
      `{ raidBosses { fetchedAt refreshing bosses { tier boss { key name kind imageUrl } } } }`,
    );
    expect(raidBosses.refreshing).toBe(false);
    const byKey = new Map(raidBosses.bosses.map((b: Data) => [b.boss.key, b]));
    expect(byKey.get("LAPRAS|SHADOW")).toMatchObject({
      tier: "3-Star",
      boss: { name: "Shadow Lapras", kind: "SHADOW" },
    });
    expect(byKey.has("LAPRAS")).toBe(true);
    expect(byKey.get("pm436")).toMatchObject({ boss: { name: "Bronzor" } });
    expect(await errorCode(null, `{ raidBosses { fetchedAt } }`)).toBe("UNAUTHENTICATED");
  });

  it("checks and unchecks, each version on its own", async () => {
    const id = await addAccount(ann, "Ash");
    expect((await set(id, "LAPRAS|SHADOW")).boss).toEqual({
      key: "LAPRAS|SHADOW",
      name: "Shadow Lapras",
    });
    await set(id, "LAPRAS");
    await set(id, "LAPRAS"); // again: still once
    await set(id, "pm436");
    // From an older raid: not in raids now.
    const all = await set(id, "GROUDON|PRIMAL");
    expect(all.account.raidedBosses).toEqual([
      { key: "LAPRAS", name: "Lapras", kind: "NORMAL", dex: 131 },
      { key: "LAPRAS|SHADOW", name: "Shadow Lapras", kind: "SHADOW", dex: 131 },
      { key: "GROUDON|PRIMAL", name: "Primal Groudon", kind: "PRIMAL", dex: 383 },
      { key: "pm436", name: "Bronzor", kind: "NORMAL", dex: 436 },
    ]);
    expect(await RaidedBossModel.countDocuments({ accountId: id })).toBe(4);

    expect(keysOf(await set(id, "LAPRAS", false))).toEqual([
      "LAPRAS|SHADOW",
      "GROUDON|PRIMAL",
      "pm436",
    ]);
    // Unchecking one that isn't checked is fine.
    expect(keysOf(await set(id, "LAPRAS", false))).toHaveLength(3);
  });

  it("saves the same boss checked twice at once only once", async () => {
    const id = await addAccount(ann, "Ash");
    await Promise.all([set(id, "LAPRAS"), set(id, "LAPRAS"), set(id, "HO_OH")]);
    expect(await RaidedBossModel.countDocuments({ accountId: id })).toBe(2);
  });

  it("refuses bosses that can't be", async () => {
    const id = await addAccount(ann, "Ash");
    for (const key of ["NOT_A_POKEMON", "LAPRAS|MEGA", "LAPRAS|NORMAL", "lapras", "pm999", ""]) {
      expect(await errorCode(ann, SET, { id, key, raided: true }), key).toBe("BAD_USER_INPUT");
    }
    expect(await RaidedBossModel.countDocuments()).toBe(0);
  });

  it("keeps each person's to themselves", async () => {
    const id = await addAccount(ann, "Ash");
    await set(id, "LAPRAS");
    for (const raided of [true, false]) {
      expect(await errorCode(bob, SET, { id, key: "LAPRAS", raided })).toBe("NOT_FOUND");
      expect(await errorCode(null, SET, { id, key: "LAPRAS", raided })).toBe("UNAUTHENTICATED");
    }
    expect(await RaidedBossModel.countDocuments()).toBe(1);
  });

  it("stops at the limit, but can still uncheck", async () => {
    const id = await addAccount(ann, "Ash");
    const owner = (await GoAccountModel.findById(id).lean())!.ownerId;
    await RaidedBossModel.insertMany(
      Array.from({ length: RAIDED_LIMIT }, (_, i) => ({
        ownerId: owner,
        accountId: id,
        key: `TEST_${i}`,
      })),
    );
    expect(await errorCode(ann, SET, { id, key: "LAPRAS", raided: true })).toBe("BAD_USER_INPUT");
    await set(id, "TEST_0", false);
    expect(keysOf(await set(id, "LAPRAS"))).toHaveLength(RAIDED_LIMIT);
  });

  const SET_MANY = `mutation ($ids: [ID!]!, $key: ID!, $raided: Boolean!) {
    setRaidedForAccounts(accountIds: $ids, key: $key, raided: $raided) {
      accounts { id raidedBosses { key } } boss { key name } } }`;
  const setMany = async (ids: string[], key: string, raided = true) =>
    (await run(ann, SET_MANY, { ids, key, raided })).setRaidedForAccounts;

  it("checks many accounts at once, returning only the ones that changed", async () => {
    const [ash, misty, brock] = [
      await addAccount(ann, "Ash"),
      await addAccount(ann, "Misty"),
      await addAccount(ann, "Brock"),
    ];
    await set(ash, "HO_OH");
    await set(misty, "LAPRAS");
    // Misty has it already; the same account twice counts once.
    const checked = await setMany([ash, misty, brock, ash], "LAPRAS");
    expect(checked.boss).toEqual({ key: "LAPRAS", name: "Lapras" });
    expect(checked.accounts).toEqual([
      { id: ash, raidedBosses: [{ key: "LAPRAS" }, { key: "HO_OH" }] },
      { id: brock, raidedBosses: [{ key: "LAPRAS" }] },
    ]);
    expect(await RaidedBossModel.countDocuments({ key: "LAPRAS", createdAt: { $ne: null } })).toBe(
      3,
    );
    expect((await setMany([ash, misty, brock], "LAPRAS")).accounts).toEqual([]);

    // Undo: unchecking the returned accounts leaves Misty's.
    const undone = await setMany([ash, brock], "LAPRAS", false);
    expect(undone.accounts.map((a: Data) => a.id)).toEqual([ash, brock]);
    const left = await RaidedBossModel.find({ key: "LAPRAS" }).lean();
    expect(left.map((r) => r.accountId.toString())).toEqual([misty]);
  });

  it("changes nothing when one of many accounts can't be changed", async () => {
    const ash = await addAccount(ann, "Ash");
    const gary = await addAccount(bob, "Gary");
    const vars = (ids: string[], key = "LAPRAS") => ({ ids, key, raided: true });
    expect(await errorCode(ann, SET_MANY, vars([ash, gary]))).toBe("NOT_FOUND");
    expect(await errorCode(ann, SET_MANY, vars([ash, "nope"]))).toBe("NOT_FOUND");
    expect(await errorCode(null, SET_MANY, vars([ash]))).toBe("UNAUTHENTICATED");
    expect(await errorCode(ann, SET_MANY, vars([]))).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, SET_MANY, vars(Array(1001).fill(ash)))).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, SET_MANY, vars([ash], "NOT_A_POKEMON"))).toBe("BAD_USER_INPUT");
    expect(await RaidedBossModel.countDocuments()).toBe(0);

    // One with no room: the others aren't checked either.
    const full = await addAccount(ann, "Full");
    const { ownerId } = (await GoAccountModel.findById(full).lean())!;
    await RaidedBossModel.insertMany(
      Array.from({ length: RAIDED_LIMIT }, (_, i) => ({
        ownerId,
        accountId: full,
        key: `TEST_${i}`,
      })),
    );
    expect(await errorCode(ann, SET_MANY, vars([ash, full]))).toBe("BAD_USER_INPUT");
    expect(await RaidedBossModel.countDocuments({ accountId: ash })).toBe(0);
  });

  it("goes with its account when that's deleted", async () => {
    const ash = await addAccount(ann, "Ash");
    const misty = await addAccount(ann, "Misty");
    await set(ash, "LAPRAS");
    await set(misty, "LAPRAS");
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash });
    const left = await RaidedBossModel.find().lean();
    expect(left.map((r) => r.accountId.toString())).toEqual([misty]);
  });

  it("travels in the export file, and older files still import", async () => {
    const id = await addAccount(ann, "Ash");
    await set(id, "LAPRAS|SHADOW");
    await set(id, "pm436");
    const { accountExport } = await run(ann, `{ accountExport }`);
    const file = JSON.parse(accountExport);
    expect(file.accounts[0].raidedBosses).toEqual([
      { key: "LAPRAS|SHADOW", name: "Shadow Lapras" },
      { key: "pm436", name: "Bronzor" },
    ]);

    const IMPORT = `mutation ($data: String!) { importAccounts(data: $data) {
      me { accounts { name raidedBosses { name } } } } }`;
    const older = { ...file.accounts[0], name: "Misty", raidedBosses: undefined };
    const data = JSON.stringify({ ...file, accounts: [...file.accounts, older] });
    const { importAccounts } = await run(bob, IMPORT, { data });
    expect(importAccounts.me.accounts).toEqual([
      { name: "Ash", raidedBosses: [{ name: "Shadow Lapras" }, { name: "Bronzor" }] },
      { name: "Misty", raidedBosses: [] },
    ]);

    const broken = { ...file.accounts[0], name: "Brock", raidedBosses: [{ key: "nope!" }] };
    const bad = JSON.stringify({ ...file, accounts: [broken] });
    expect(await errorCode(bob, IMPORT, { data: bad })).toBe("BAD_USER_INPUT");
  });
});
