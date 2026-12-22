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
  RAID_FEED_URL,
  RaidDataUnavailable,
  raidFeed,
  RAIDS_RETRY_MS,
  RAIDS_SAVED_MS,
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

// The Rising Star Tracker: reading ScrapedDuck's feed, asking it about once an hour however many
// servers are running, and checking bosses through the API. The feed itself is never called.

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
    expect(kinds("CHANDELURE")).toEqual(["NORMAL", "SHADOW", "MEGA"]); // no picture uploaded
    expect(kinds("RAICHU_ALOLA")).toEqual(["NORMAL", "SHADOW"]);
    expect(kinds("PIKACHU_POP_STAR")).toEqual(["NORMAL"]);
  });
});

describe("asking the feed", () => {
  const answer = (...names: string[]) =>
    Response.json(names.map((n) => entry(n, "3-Star Raids", "pm95")));

  /** Uses the real path, with fetch replaced. */
  function stubFeed(respond: () => Response | Promise<Response>) {
    vi.stubEnv("RAID_FEED", "");
    const fetch = vi.fn(async () => respond());
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  /** Only the clock: MongoDB's own timers keep running. */
  function setClock(ms: number) {
    vi.useFakeTimers({ now: ms, toFake: ["Date"] });
  }

  const names = async () => (await raidFeed()).bosses.map((b) => b.name);

  it("asks once, then uses memory and the saved copy for an hour", async () => {
    const start = Date.now();
    setClock(start);
    const fetch = stubFeed(() => answer("Onix"));
    expect(await Promise.all([names(), names()])).toEqual([["Onix"], ["Onix"]]);
    expect(await names()).toEqual(["Onix"]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(RAID_FEED_URL, expect.anything());

    // Another server (nothing in memory) 59 minutes later.
    resetRaidMemory();
    setClock(start + RAIDS_SAVED_MS - 60_000);
    expect(await names()).toEqual(["Onix"]);
    expect(fetch).toHaveBeenCalledTimes(1);

    resetRaidMemory();
    setClock(start + RAIDS_SAVED_MS + 1000);
    fetch.mockImplementation(async () => answer("Magneton"));
    expect(await names()).toEqual(["Magneton"]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("lets one server refresh while the others keep the saved copy", async () => {
    const start = Date.now();
    setClock(start);
    const fetch = stubFeed(() => answer("Onix"));
    await names();
    setClock(start + RAIDS_SAVED_MS + 1000);

    // The first server's fetch waits until the second one has answered.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    fetch.mockImplementation(async () => {
      await held;
      return answer("Magneton");
    });
    resetRaidMemory();
    const first = names();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    resetRaidMemory();
    expect(await names()).toEqual(["Onix"]);
    release();
    expect(await first).toEqual(["Magneton"]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an error", () => new Response("no", { status: 500 })],
    ["an empty list", () => Response.json([])],
    ["something else", () => Response.json({ moved: true })],
    ["nothing at all", () => Promise.reject(new Error("offline"))],
  ])("keeps the saved copy for 10 minutes after %s", async (_what, broken) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const start = Date.now();
    setClock(start);
    const fetch = stubFeed(() => answer("Onix"));
    await names();

    const late = start + RAIDS_SAVED_MS + 1000;
    fetch.mockImplementation(async () => broken());
    resetRaidMemory();
    setClock(late);
    expect(await names()).toEqual(["Onix"]);
    expect((await raidFeed()).fetchedAt.getTime()).toBe(start);
    resetRaidMemory();
    setClock(late + RAIDS_RETRY_MS - 1000);
    expect(await names()).toEqual(["Onix"]);
    expect(fetch).toHaveBeenCalledTimes(2);

    resetRaidMemory();
    setClock(late + RAIDS_RETRY_MS + 1000);
    fetch.mockImplementation(async () => answer("Magneton"));
    expect(await names()).toEqual(["Magneton"]);
  });

  it("says so when nothing is saved and the feed can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFeed(() => new Response("no", { status: 500 }));
    await expect(raidFeed()).rejects.toBeInstanceOf(RaidDataUnavailable);
    resetRaidMemory();
    expect(await errorCode(ann, `{ raidBosses { fetchedAt } }`)).toBe("RAID_DATA_UNAVAILABLE");
    expect((await RaidBossCacheModel.findById(RAID_CACHE_ID).lean())?.bosses).toBeUndefined();
  });

  it("never asks with RAID_FEED=sample", async () => {
    const fetch = stubFeed(() => answer("Onix"));
    vi.stubEnv("RAID_FEED", "sample");
    expect((await raidFeed()).bosses.length).toBeGreaterThan(5);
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
      `{ raidBosses { fetchedAt bosses { tier boss { key name kind imageUrl } } } }`,
    );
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
