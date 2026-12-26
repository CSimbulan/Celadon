import { graphql, type ExecutionResult } from "graphql";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ACCOUNT_LIMIT } from "../src/lib/accounts";
import { GROUP_LIMIT } from "../src/lib/groups";
import { NOTE_LIMIT } from "../src/lib/notes";
import { positionsAfter } from "../src/lib/position";
import { OUTBOX_ENTRY_LIMIT } from "../src/lib/trade";
import { connectDb } from "../src/server/db/connect";
import { deleteUser } from "../src/server/delete-user";
import {
  AccountGroupModel,
  EmailTokenModel,
  RateLimitModel,
  SignInFailureModel,
  BattlePartyModel,
  GoAccountModel,
  GymModel,
  LuckyPairModel,
  MedalDefinitionModel,
  MedalProgressModel,
  NoteModel,
  NoteTagModel,
  RaidedBossModel,
  TradeFodderModel,
  UnownModel,
  UserModel,
  WishlistColumnModel,
  WishlistMarkModel,
  WishlistTagModel,
} from "../src/server/db/models";
import { createContext } from "../src/server/graphql/context";
import { schema } from "../src/server/graphql/schema";

// The real schema, run through graphql() against an in-memory MongoDB, as Ann and Bob.

let mongo: MongoMemoryServer;
let ann: string;
let bob: string;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri("celadon-graphql-test"));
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
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;

async function exec(userId: string | null, source: string, variableValues?: object) {
  return (await graphql({
    schema,
    source,
    variableValues: variableValues as Record<string, unknown>,
    contextValue: createContext(userId),
  })) as ExecutionResult<Data>;
}

/** Run as `userId`, failing the test on any GraphQL error. */
async function run(userId: string | null, source: string, variableValues?: object) {
  const result = await exec(userId, source, variableValues);
  if (result.errors?.length) throw result.errors[0];
  return result.data!;
}

/** The error code of a query that must fail. */
async function errorCode(userId: string | null, source: string, variableValues?: object) {
  const result = await exec(userId, source, variableValues);
  if (!result.errors?.length) throw new Error("Expected an error");
  return result.errors[0].extensions?.code;
}

const ACCOUNT_FIELDS = `id name team level friendCode referralCode raidPasses remoteRaidPasses maxParticles coins rareCandy rareCandyXl raidPassesUpdatedAt remoteRaidPassesUpdatedAt maxParticlesUpdatedAt coinsUpdatedAt rareCandyUpdatedAt rareCandyXlUpdatedAt`;

async function addAccount(userId: string, input: object) {
  const data = await run(
    userId,
    `mutation ($input: AccountInput!) { createAccount(input: $input) { accounts { ${ACCOUNT_FIELDS} } } }`,
    { input },
  );
  return data.createAccount.accounts.at(-1) as { id: string; name: string };
}

/** The id of the owner's tag with this name (the default tags are added on first load). */
async function tagId(userId: string, name: string): Promise<string> {
  const { me } = await run(userId, `{ me { noteTags { id name } } }`);
  return me.noteTags.find((t: { name: string }) => t.name === name).id;
}

const names = async (userId: string) =>
  (await run(userId, `{ me { accounts { name } } }`)).me.accounts.map(
    (a: { name: string }) => a.name,
  );

describe("accounts", () => {
  it("are created with defaults, in order, and returned on the owner", async () => {
    const created = await addAccount(ann, {
      name: " Ash ",
      team: "VALOR",
      friendCode: "1234 5678 9012",
      referralCode: "ab12",
    });
    expect(created).toMatchObject({
      name: "Ash",
      team: "VALOR",
      level: 1,
      friendCode: "123456789012",
      referralCode: "AB12",
      raidPasses: 0,
      remoteRaidPasses: 0,
      maxParticles: 0,
      coins: 0,
      rareCandy: 0,
      rareCandyXl: 0,
      raidPassesUpdatedAt: null,
      remoteRaidPassesUpdatedAt: null,
      maxParticlesUpdatedAt: null,
      coinsUpdatedAt: null,
      rareCandyUpdatedAt: null,
      rareCandyXlUpdatedAt: null,
    });
    await addAccount(ann, { name: "Misty" });
    await addAccount(ann, { name: "Brock" });
    expect(await names(ann)).toEqual(["Ash", "Misty", "Brock"]);
  });

  it("refuse bad values", async () => {
    const create = `mutation ($input: AccountInput!) { createAccount(input: $input) { id } }`;
    expect(await errorCode(ann, create, { input: {} })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, create, { input: { name: "Ash", level: 81 } })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(ann, create, { input: { name: "Ash", friendCode: "123" } })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(ann, create, { input: { name: "Ash", raidPasses: -2 } })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await GoAccountModel.countDocuments()).toBe(0);
  });

  it("squeeze extra spaces and refuse a name another account has, ignoring case", async () => {
    const create = `mutation ($input: AccountInput!) { createAccount(input: $input) { id } }`;
    const ash = await addAccount(ann, { name: "  Ash   Ketchum " });
    expect(ash.name).toBe("Ash Ketchum");
    const misty = await addAccount(ann, { name: "Misty" });
    // Import and Create Bulk Accounts treat these as the same account, so they can't both exist.
    for (const name of ["ash ketchum", "ASH  KETCHUM"]) {
      const result = await exec(ann, create, { input: { name } });
      expect(result.errors?.[0]?.message).toBe(
        `You already have an account called "${name.replace(/ +/g, " ")}"`,
      );
    }
    const rename = `mutation ($id: ID!, $input: AccountInput!) { updateAccount(id: $id, input: $input) { name } }`;
    expect(await errorCode(ann, rename, { id: misty.id, input: { name: "Ash ketchum" } })).toBe(
      "BAD_USER_INPUT",
    );
    // Its own name in another case is fine, and Bob can have the same name.
    await run(ann, rename, { id: ash.id, input: { name: "ASH KETCHUM" } });
    await addAccount(bob, { name: "Ash Ketchum" });
    expect(await names(ann)).toEqual(["ASH KETCHUM", "Misty"]);
  });

  describe("created with a group and notes", () => {
    const CREATE = `mutation ($input: AccountInput!, $groupId: ID, $newGroupName: String, $notes: [NewAccountNoteInput!]) {
      createAccount(input: $input, groupId: $groupId, newGroupName: $newGroupName, notes: $notes) {
        groups { id name }
        accounts { name groupId notes { tab text priority dueAt tags { name } } }
        notes { text }
      }
    }`;
    const groupId = async (userId: string, name: string) =>
      (
        await run(
          userId,
          `mutation ($n: String!) { createGroup(input: { name: $n }) { groups { id name } } }`,
          {
            n: name,
          },
        )
      ).createGroup.groups.find((g: { name: string }) => g.name === name).id as string;

    it("join an existing group and get General notes, newest first", async () => {
      const raids = await groupId(ann, "Raids");
      const trade = await tagId(ann, "Trade");
      const data = await run(ann, CREATE, {
        input: { name: "Ash" },
        groupId: raids,
        notes: [
          {
            text: " Trade the Shinies ",
            priority: "HIGH",
            tagIds: [trade],
            dueAt: "2026-08-08T19:00:00.000Z",
          },
          { text: "Walk 5 km" },
          { text: "Spin stops" },
        ],
      });
      const ash = data.createAccount.accounts[0];
      expect(ash.groupId).toBe(raids);
      expect(ash.notes).toEqual([
        {
          tab: "GENERAL",
          text: "Trade the Shinies",
          priority: "HIGH",
          dueAt: "2026-08-08T19:00:00.000Z",
          tags: [{ name: "Trade" }],
        },
        { tab: "GENERAL", text: "Spin stops", priority: "NORMAL", dueAt: null, tags: [] },
        { tab: "GENERAL", text: "Walk 5 km", priority: "NORMAL", dueAt: null, tags: [] },
      ]);
      expect(data.createAccount.notes).toHaveLength(3);
    });

    it("make a new group named for them", async () => {
      const data = await run(ann, CREATE, { input: { name: "Ash" }, newGroupName: " Alts " });
      const [alts] = data.createAccount.groups;
      expect(alts.name).toBe("Alts");
      expect(data.createAccount.accounts[0].groupId).toBe(alts.id);
      expect(data.createAccount.accounts[0].notes).toEqual([]);
    });

    it("save nothing when any part is wrong", async () => {
      const raids = await groupId(ann, "Raids");
      const bobs = await groupId(bob, "Bob's");
      const bad = [
        { input: { name: "Ash" }, newGroupName: "RAIDS" }, // taken, ignoring case
        { input: { name: "Ash" }, newGroupName: " " },
        { input: { name: "Ash" }, newGroupName: "x".repeat(31) },
        { input: { name: "Ash" }, groupId: raids, newGroupName: "Other" },
        { input: { name: "Ash" }, notes: [{ text: "Fine" }, { text: "  " }] },
        { input: { name: "" }, newGroupName: "Fresh", notes: [{ text: "hi" }] },
      ];
      for (const variables of bad) {
        expect(await errorCode(ann, CREATE, variables)).toBe("BAD_USER_INPUT");
      }
      // Someone else's group is not found, as if it didn't exist.
      expect(await errorCode(ann, CREATE, { input: { name: "Ash" }, groupId: bobs })).toBe(
        "NOT_FOUND",
      );
      expect(await GoAccountModel.countDocuments()).toBe(0);
      expect(await NoteModel.countDocuments()).toBe(0);
      expect(await AccountGroupModel.countDocuments({ ownerId: ann })).toBe(1);
    });
  });

  it("update one field at a time, keeping the rest", async () => {
    const { id } = await addAccount(ann, { name: "Ash", level: 30, raidPasses: 2 });
    const update = `mutation ($id: ID!, $input: AccountInput!) { updateAccount(id: $id, input: $input) { ${ACCOUNT_FIELDS} } }`;
    const data = await run(ann, update, { id, input: { raidPasses: 5 } });
    expect(data.updateAccount).toMatchObject({ name: "Ash", level: 30, raidPasses: 5 });
    const cleared = await run(ann, update, { id, input: { friendCode: "" } });
    expect(cleared.updateAccount.friendCode).toBe("");
    expect(await errorCode(ann, update, { id, input: { name: "" } })).toBe("BAD_USER_INPUT");
  });

  it("remember when each count last changed", async () => {
    const before = Date.now();
    const created = (await addAccount(ann, { name: "Ash", raidPasses: 2, coins: 0 })) as Record<
      string,
      unknown
    >;
    // A count entered above 0 is stamped when the account is added; one left at 0 isn't.
    expect(Date.parse(created.raidPassesUpdatedAt as string)).toBeGreaterThanOrEqual(before);
    expect(created.coinsUpdatedAt).toBeNull();
    expect(created.maxParticlesUpdatedAt).toBeNull();

    const id = created.id as string;
    const update = `mutation ($id: ID!, $input: AccountInput!) { updateAccount(id: $id, input: $input) { ${ACCOUNT_FIELDS} } }`;
    const coins = (await run(ann, update, { id, input: { coins: 1200 } })).updateAccount;
    expect(coins.coins).toBe(1200);
    expect(Date.parse(coins.coinsUpdatedAt)).toBeGreaterThanOrEqual(before);
    // Other counts keep their own times.
    expect(coins.raidPassesUpdatedAt).toBe(created.raidPassesUpdatedAt);
    expect(coins.maxParticlesUpdatedAt).toBeNull();

    // Saving the same number, or another field, doesn't move a count's time.
    await GoAccountModel.updateOne(
      { _id: id },
      { $set: { coinsUpdatedAt: new Date("2026-01-01T00:00:00Z") } },
    );
    const same = (await run(ann, update, { id, input: { coins: 1200, level: 20 } })).updateAccount;
    expect(same.coinsUpdatedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(same.raidPassesUpdatedAt).toBe(created.raidPassesUpdatedAt);
    const changed = (await run(ann, update, { id, input: { coins: 1100 } })).updateAccount;
    expect(Date.parse(changed.coinsUpdatedAt)).toBeGreaterThanOrEqual(before);
  });

  it("remember when Rare Candy and Rare Candy XL last changed, each on its own", async () => {
    const before = Date.now();
    const created = (await addAccount(ann, { name: "Ash", rareCandy: 120 })) as Record<
      string,
      unknown
    >;
    expect(created.rareCandy).toBe(120);
    expect(Date.parse(created.rareCandyUpdatedAt as string)).toBeGreaterThanOrEqual(before);
    expect(created.rareCandyXlUpdatedAt).toBeNull();

    const id = created.id as string;
    const update = `mutation ($id: ID!, $input: AccountInput!) { updateAccount(id: $id, input: $input) { ${ACCOUNT_FIELDS} } }`;
    await GoAccountModel.updateOne(
      { _id: id },
      { $set: { rareCandyUpdatedAt: new Date("2026-01-01T00:00:00Z") } },
    );
    const xl = (await run(ann, update, { id, input: { rareCandy: 120, rareCandyXl: 15 } }))
      .updateAccount;
    expect(xl.rareCandyXl).toBe(15);
    expect(Date.parse(xl.rareCandyXlUpdatedAt)).toBeGreaterThanOrEqual(before);
    // The same Rare Candy number keeps its old time.
    expect(xl.rareCandyUpdatedAt).toBe("2026-01-01T00:00:00.000Z");

    const create = `mutation ($input: AccountInput!) { createAccount(input: $input) { id } }`;
    expect(await errorCode(ann, create, { input: { name: "Misty", rareCandy: -1 } })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(ann, update, { id, input: { rareCandyXl: 100_000 } })).toBe(
      "BAD_USER_INPUT",
    );
  });

  it("read Rare Candy as 0 on accounts saved before it was tracked", async () => {
    const { id } = await addAccount(ann, { name: "Old" });
    await GoAccountModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      {
        $unset: {
          rareCandy: "",
          rareCandyXl: "",
          rareCandyUpdatedAt: "",
          rareCandyXlUpdatedAt: "",
        },
      },
    );
    const { me } = await run(
      ann,
      `{ me { accounts { rareCandy rareCandyXl rareCandyUpdatedAt rareCandyXlUpdatedAt } } }`,
    );
    expect(me.accounts).toEqual([
      { rareCandy: 0, rareCandyXl: 0, rareCandyUpdatedAt: null, rareCandyXlUpdatedAt: null },
    ]);
  });

  it("read coins as 0 on accounts saved before coins were tracked", async () => {
    const { id } = await addAccount(ann, { name: "Old" });
    await GoAccountModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $unset: { coins: "", coinsUpdatedAt: "" } },
    );
    const { me } = await run(ann, `{ me { accounts { coins coinsUpdatedAt } } }`);
    expect(me.accounts).toEqual([{ coins: 0, coinsUpdatedAt: null }]);
    const update = `mutation ($id: ID!) { updateAccount(id: $id, input: { coins: 0 }) { coinsUpdatedAt } }`;
    expect((await run(ann, update, { id })).updateAccount.coinsUpdatedAt).toBeNull();
  });

  it("move between neighbours, and to the end", async () => {
    const a = await addAccount(ann, { name: "A" });
    const b = await addAccount(ann, { name: "B" });
    const c = await addAccount(ann, { name: "C" });
    const move = `mutation ($id: ID!, $before: ID, $after: ID) { moveAccount(id: $id, beforeId: $before, afterId: $after) { accounts { name } } }`;
    // C to the top (above A).
    await run(ann, move, { id: c.id, after: a.id });
    expect(await names(ann)).toEqual(["C", "A", "B"]);
    // C between A and B.
    await run(ann, move, { id: c.id, before: a.id, after: b.id });
    expect(await names(ann)).toEqual(["A", "C", "B"]);
    // A to the end.
    const data = await run(ann, move, { id: a.id });
    expect(data.moveAccount.accounts.map((x: { name: string }) => x.name)).toEqual(["C", "B", "A"]);
  });

  it("keeps a separate order per dashboard tab, falling back to GENERAL until moved", async () => {
    const a = await addAccount(ann, { name: "A" });
    await addAccount(ann, { name: "B" });
    const c = await addAccount(ann, { name: "C" });
    const move = `mutation ($id: ID!, $before: ID, $after: ID, $tab: NoteTab) {
      moveAccount(id: $id, beforeId: $before, afterId: $after, tab: $tab) {
        accounts { name position(tab: $tab) }
      }
    }`;
    const namesOn = async (tab: string) => {
      const accounts: { name: string; position: string }[] = (
        await run(ann, `{ me { accounts { name position(tab: ${tab}) } } }`)
      ).me.accounts;
      return [...accounts].sort((x, y) => (x.position < y.position ? -1 : 1)).map((x) => x.name);
    };

    // Reordering on BATTLE moves C to the top there, but GENERAL (and other tabs) are untouched.
    await run(ann, move, { id: c.id, after: a.id, tab: "BATTLE" });
    expect(await namesOn("BATTLE")).toEqual(["C", "A", "B"]);
    expect(await namesOn("GENERAL")).toEqual(["A", "B", "C"]);
    expect(await namesOn("TRADE")).toEqual(["A", "B", "C"]);

    // Reordering A on GENERAL afterwards doesn't touch C's own BATTLE-specific position.
    const cBattlePosition = async () =>
      (await run(ann, `{ me { accounts { name position(tab: BATTLE) } } }`)).me.accounts.find(
        (x: { name: string }) => x.name === "C",
      ).position;
    const before = await cBattlePosition();
    await run(ann, move, { id: a.id, tab: "GENERAL" });
    expect(await namesOn("GENERAL")).toEqual(["B", "C", "A"]);
    expect(await cBattlePosition()).toBe(before);
  });

  it("move accounts saved before per-tab order (only the old flat position)", async () => {
    const ownerId = new mongoose.Types.ObjectId(ann);
    // Stored the old way: a flat `position`, no `positions.GENERAL`.
    const { insertedIds } = await GoAccountModel.collection.insertMany(
      ["A", "B", "C"].map((name, i) => ({
        ownerId,
        name,
        team: "NONE",
        level: 1,
        friendCode: "",
        referralCode: "",
        raidPasses: 0,
        remoteRaidPasses: 0,
        maxParticles: 0,
        position: `a${i}`,
      })),
    );
    const [a, , c] = Object.values(insertedIds).map(String);
    const move = `mutation ($id: ID!, $before: ID, $after: ID) { moveAccount(id: $id, beforeId: $before, afterId: $after) { accounts { name } } }`;
    expect(await names(ann)).toEqual(["A", "B", "C"]);
    // C to the top, then A to the end.
    let data = await run(ann, move, { id: c, after: a });
    expect(data.moveAccount.accounts.map((x: { name: string }) => x.name)).toEqual(["C", "A", "B"]);
    data = await run(ann, move, { id: a });
    expect(data.moveAccount.accounts.map((x: { name: string }) => x.name)).toEqual(["C", "B", "A"]);
    expect(await names(ann)).toEqual(["C", "B", "A"]);
    // A new account goes after them.
    await addAccount(ann, { name: "D" });
    expect(await names(ann)).toEqual(["C", "B", "A", "D"]);
  });

  it("delete with their notes", async () => {
    const a = await addAccount(ann, { name: "A" });
    const b = await addAccount(ann, { name: "B" });
    const note = `mutation ($id: ID!) { createNote(accountId: $id, tab: GENERAL, text: "hi") { me { id } } }`;
    await run(ann, note, { id: a.id });
    await run(ann, note, { id: b.id });
    const data = await run(
      ann,
      `mutation ($id: ID!) { deleteAccount(id: $id) { accounts { name } notes { account { name } } } }`,
      { id: a.id },
    );
    expect(data.deleteAccount.accounts).toEqual([{ name: "B" }]);
    expect(data.deleteAccount.notes).toEqual([{ account: { name: "B" } }]);
    expect(await NoteModel.countDocuments()).toBe(1);
  });
});

describe("main account", () => {
  const setMain = (userId: string, id: string, main = true) =>
    run(
      userId,
      `mutation ($id: ID!, $main: Boolean!) {
        setMainAccount(id: $id, main: $main) { accounts { name favorite main } }
      }`,
      { id, main },
    ).then(
      (d) => d.setMainAccount.accounts as { name: string; favorite: boolean; main: boolean }[],
    );

  it("is one account, starred and moved to the top of the General order", async () => {
    await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    const brock = await addAccount(ann, { name: "Brock" });

    expect(await setMain(ann, brock.id)).toEqual([
      { name: "Brock", favorite: true, main: true },
      { name: "Ash", favorite: false, main: false },
      { name: "Misty", favorite: false, main: false },
    ]);
    // A new main replaces the old one, which keeps its star and its place.
    expect(await setMain(ann, misty.id)).toEqual([
      { name: "Misty", favorite: true, main: true },
      { name: "Brock", favorite: true, main: false },
      { name: "Ash", favorite: false, main: false },
    ]);
    // Unmarking leaves it starred and where it is.
    expect(await setMain(ann, misty.id, false)).toEqual([
      { name: "Misty", favorite: true, main: false },
      { name: "Brock", favorite: true, main: false },
      { name: "Ash", favorite: false, main: false },
    ]);
    // Only the General order moves.
    const positions = await run(ann, `{ me { accounts { name position(tab: TRADE) } } }`);
    expect(positions.me.accounts.map((a: { name: string }) => a.name)).toEqual([
      "Misty",
      "Brock",
      "Ash",
    ]);
  });

  it("can't be unstarred, while other accounts can", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    await setMain(ann, ash.id);
    const update = `mutation ($id: ID!, $favorite: Boolean!) {
      updateAccount(id: $id, input: { favorite: $favorite }) { favorite }
    }`;
    expect(await errorCode(ann, update, { id: ash.id, favorite: false })).toBe("BAD_USER_INPUT");
    expect((await run(ann, update, { id: misty.id, favorite: true })).updateAccount).toEqual({
      favorite: true,
    });
    expect((await run(ann, update, { id: misty.id, favorite: false })).updateAccount).toEqual({
      favorite: false,
    });
  });

  it("is per owner, and someone else's account is NOT_FOUND", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const brock = await addAccount(bob, { name: "Brock" });
    await setMain(ann, ash.id);
    expect(await setMain(bob, brock.id)).toEqual([{ name: "Brock", favorite: true, main: true }]);
    expect(
      await errorCode(bob, `mutation ($id: ID!) { setMainAccount(id: $id, main: true) { id } }`, {
        id: ash.id,
      }),
    ).toBe("NOT_FOUND");
    expect((await GoAccountModel.findById(ash.id).lean())?.main).toBe(true);
  });

  it("allows only one per owner in the database", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    await GoAccountModel.updateOne({ _id: ash.id }, { $set: { main: true } });
    await expect(
      GoAccountModel.updateOne({ _id: misty.id }, { $set: { main: true } }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});

describe("bulk accounts", () => {
  const BULK = `mutation ($prefix: String!, $last: Int!, $digits: Int!, $startAt: Int!, $team: Team, $groupId: ID, $newGroupName: String) {
    createBulkAccounts(prefix: $prefix, last: $last, digits: $digits, startAt: $startAt, team: $team, groupId: $groupId, newGroupName: $newGroupName) {
      created
      skipped
      me { groups { id name } accounts { name team bulk groupId } }
    }
  }`;
  const bulk = (userId: string, vars: object) =>
    run(userId, BULK, { digits: 2, startAt: 0, ...vars }).then((d) => d.createBulkAccounts);

  it("are made at the end, padded, with one team and a new group", async () => {
    await addAccount(ann, { name: "Main" });
    const result = await bulk(ann, {
      prefix: "aaa",
      last: 3,
      digits: 4,
      startAt: 1,
      team: "MYSTIC",
      newGroupName: "Farm",
    });
    expect(result.created).toBe(3);
    expect(result.skipped).toEqual([]);
    const [farm] = result.me.groups;
    expect(farm.name).toBe("Farm");
    expect(result.me.accounts).toEqual([
      { name: "Main", team: "NONE", bulk: false, groupId: null },
      { name: "aaa0001", team: "MYSTIC", bulk: true, groupId: farm.id },
      { name: "aaa0002", team: "MYSTIC", bulk: true, groupId: farm.id },
      { name: "aaa0003", team: "MYSTIC", bulk: true, groupId: farm.id },
    ]);
  });

  it("skip names the owner already has, ignoring case", async () => {
    await addAccount(ann, { name: "AAA01" });
    await addAccount(bob, { name: "aaa02" });
    const result = await bulk(ann, { prefix: "aaa", last: 2 });
    expect(result.created).toBe(2);
    expect(result.skipped).toEqual(["aaa01"]);
    expect(await names(ann)).toEqual(["AAA01", "aaa00", "aaa02"]);
  });

  it("make no new group when every name is skipped", async () => {
    await bulk(ann, { prefix: "b", last: 1 });
    const result = await bulk(ann, { prefix: "b", last: 1, newGroupName: "Empty" });
    expect(result).toMatchObject({ created: 0, skipped: ["b00", "b01"] });
    expect(await AccountGroupModel.countDocuments()).toBe(0);
  });

  it("refuse bad input and someone else's group, saving nothing", async () => {
    const bobGroup = await AccountGroupModel.create({
      ownerId: bob,
      name: "Bob's",
      nameKey: "bob's",
    });
    const bad: object[] = [
      { prefix: "a", last: 100 }, // needs 3 digits
      { prefix: " ", last: 1 },
      { prefix: "a", last: 600, digits: 3 },
      { prefix: "a", last: 1, startAt: 2 },
      { prefix: "a", last: 1, groupId: "x", newGroupName: "Both" },
    ];
    for (const vars of bad) {
      expect(await errorCode(ann, BULK, { digits: 2, startAt: 0, ...vars })).toBe("BAD_USER_INPUT");
    }
    expect(
      await errorCode(ann, BULK, {
        prefix: "a",
        last: 1,
        digits: 2,
        startAt: 0,
        groupId: bobGroup._id.toString(),
      }),
    ).toBe("NOT_FOUND");
    expect(await GoAccountModel.countDocuments()).toBe(0);
    expect(await AccountGroupModel.countDocuments({ ownerId: ann })).toBe(0);
  });

  it("can be added one at a time, marked and unmarked", async () => {
    const one = await run(
      ann,
      `mutation { createAccount(input: { name: "Spare", bulk: true }) { accounts { id bulk } } }`,
    );
    const { id, bulk: made } = one.createAccount.accounts[0];
    expect(made).toBe(true);
    const update = `mutation ($id: ID!, $bulk: Boolean) { updateAccount(id: $id, input: { bulk: $bulk }) { bulk } }`;
    expect((await run(ann, update, { id, bulk: false })).updateAccount.bulk).toBe(false);
    expect((await run(ann, update, { id, bulk: true })).updateAccount.bulk).toBe(true);
  });

  it("delete several at once with everything tracked for them, all or none", async () => {
    const keep = await addAccount(ann, { name: "Keep" });
    const made = await bulk(ann, { prefix: "d", last: 2 });
    const ids = (await run(ann, `{ me { accounts { id name } } }`)).me.accounts
      .filter((a: { name: string }) => a.name.startsWith("d"))
      .map((a: { id: string }) => a.id);
    expect(made.created).toBe(3);
    const note = `mutation ($id: ID!) { createNote(accountId: $id, tab: GENERAL, text: "x") { me { id } } }`;
    await run(ann, note, { id: ids[0] });
    await run(ann, note, { id: keep.id });
    await run(
      ann,
      `mutation ($ids: [ID!]!) { addGym(accountIds: $ids, input: { latitude: 1, longitude: 2, addedAt: "2026-01-01T00:00:00Z" }) { id } }`,
      { ids: [ids[0], keep.id] },
    );
    await run(
      ann,
      `mutation ($a: ID!, $b: ID!) { setLucky(accountId: $a, otherAccountId: $b, lucky: true) { id } }`,
      { a: ids[1], b: keep.id },
    );
    const bobs = await addAccount(bob, { name: "Bob's" });
    const DELETE = `mutation ($ids: [ID!]!) { deleteAccounts(ids: $ids) { accounts { name } } }`;

    // Someone else's account in the list: nothing is deleted.
    expect(await errorCode(ann, DELETE, { ids: [...ids, bobs.id] })).toBe("NOT_FOUND");
    expect(await errorCode(ann, DELETE, { ids: [] })).toBe("BAD_USER_INPUT");
    expect(await GoAccountModel.countDocuments({ ownerId: ann })).toBe(4);

    const data = await run(ann, DELETE, { ids: [...ids, ids[0]] });
    expect(data.deleteAccounts.accounts).toEqual([{ name: "Keep" }]);
    expect(await NoteModel.countDocuments()).toBe(1);
    expect(await LuckyPairModel.countDocuments()).toBe(0);
    expect(await GymModel.countDocuments()).toBe(1);
    expect(await GoAccountModel.countDocuments({ ownerId: bob })).toBe(1);
  });

  it("read as not bulk when saved before the flag existed", async () => {
    const { id } = await addAccount(ann, { name: "Old" });
    await GoAccountModel.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $unset: { bulk: "" } },
    );
    expect((await run(ann, `{ me { accounts { bulk } } }`)).me.accounts).toEqual([{ bulk: false }]);
  });
});

describe("groups", () => {
  const GROUP_FIELDS = `id name tags favorite color`;
  const CREATE = `mutation ($input: GroupInput!) { createGroup(input: $input) { groups { ${GROUP_FIELDS} } } }`;
  const UPDATE = `mutation ($id: ID!, $input: GroupInput!) { updateGroup(id: $id, input: $input) { ${GROUP_FIELDS} } }`;
  const SET = `mutation ($a: ID!, $g: ID) { setAccountGroup(accountId: $a, groupId: $g) { id groupId } }`;

  async function addGroup(userId: string, input: object) {
    const data = await run(userId, CREATE, { input });
    return data.createGroup.groups.find(
      (g: { name: string }) => g.name === (input as { name: string }).name.trim(),
    ) as { id: string; name: string };
  }

  it("are created, cleaned up, listed favorites first, and refuse duplicate names", async () => {
    await addGroup(ann, { name: "Zeta" });
    const raid = await addGroup(ann, {
      name: " Raid Team ",
      tags: [" raids ", "Raids", "", "alts", "big   raids", "Big Raids"],
      favorite: true,
      color: "TEAL",
    });
    expect(raid).toMatchObject({
      name: "Raid Team",
      tags: ["raids", "alts", "big raids"],
      favorite: true,
      color: "TEAL",
    });
    await addGroup(ann, { name: "Alpha" });
    const list = (await run(ann, `{ me { groups { name } } }`)).me.groups;
    expect(list.map((g: { name: string }) => g.name)).toEqual(["Raid Team", "Alpha", "Zeta"]);

    expect(await errorCode(ann, CREATE, { input: { name: "raid team" } })).toBe("BAD_USER_INPUT");
    // Extra spaces inside don't make a different name.
    expect(await errorCode(ann, CREATE, { input: { name: "Raid   Team" } })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, CREATE, { input: { name: "" } })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, CREATE, { input: { name: "x".repeat(31) } })).toBe(
      "BAD_USER_INPUT",
    );
    // Bob can use the same name: names are unique per owner.
    await addGroup(bob, { name: "Raid Team" });
  });

  it("update one field at a time; a null color goes back to the default", async () => {
    const g = await addGroup(ann, { name: "Alts", color: "RED" });
    await addGroup(ann, { name: "Mains" });
    const data = await run(ann, UPDATE, { id: g.id, input: { favorite: true } });
    expect(data.updateGroup).toMatchObject({ name: "Alts", favorite: true, color: "RED" });
    const reset = await run(ann, UPDATE, { id: g.id, input: { color: null, tags: ["a"] } });
    expect(reset.updateGroup).toMatchObject({ color: null, tags: ["a"], favorite: true });
    expect(await errorCode(ann, UPDATE, { id: g.id, input: { name: "MAINS" } })).toBe(
      "BAD_USER_INPUT",
    );
    const renamed = await run(ann, UPDATE, { id: g.id, input: { name: "ALTS" } });
    expect(renamed.updateGroup.name).toBe("ALTS");
  });

  it("hold accounts, and deleting one leaves its accounts in no group", async () => {
    const a = await addAccount(ann, { name: "A" });
    const b = await addAccount(ann, { name: "B" });
    const g = await addGroup(ann, { name: "Alts" });
    expect((await run(ann, SET, { a: a.id, g: g.id })).setAccountGroup.groupId).toBe(g.id);
    await run(ann, SET, { a: b.id, g: g.id });
    expect((await run(ann, SET, { a: b.id, g: null })).setAccountGroup.groupId).toBeNull();

    const data = await run(
      ann,
      `mutation ($id: ID!) { deleteGroup(id: $id) { groups { id } accounts { name groupId } } }`,
      { id: g.id },
    );
    expect(data.deleteGroup.groups).toEqual([]);
    expect(data.deleteGroup.accounts).toEqual([
      { name: "A", groupId: null },
      { name: "B", groupId: null },
    ]);
  });

  it("are private to their owner", async () => {
    const g = await addGroup(ann, { name: "Alts" });
    const mine = await addAccount(ann, { name: "A" });
    const bobs = await addAccount(bob, { name: "B" });
    expect((await run(bob, `{ me { groups { id } } }`)).me.groups).toEqual([]);
    expect(await errorCode(bob, UPDATE, { id: g.id, input: { favorite: true } })).toBe("NOT_FOUND");
    expect(await errorCode(bob, SET, { a: bobs.id, g: g.id })).toBe("NOT_FOUND");
    expect(await errorCode(bob, SET, { a: mine.id, g: null })).toBe("NOT_FOUND");
    expect(
      await errorCode(bob, `mutation ($id: ID!) { deleteGroup(id: $id) { id } }`, { id: g.id }),
    ).toBe("NOT_FOUND");
  });

  it("move as one block, side by side, on one tab only", async () => {
    const added: { id: string }[] = [];
    for (const name of ["A", "B", "C", "D", "E"]) added.push(await addAccount(ann, { name }));
    const [a, b, c, d, e] = added;
    expect(await names(ann)).toEqual(["A", "B", "C", "D", "E"]);
    const move = `mutation ($ids: [ID!]!, $before: ID, $after: ID, $tab: NoteTab) {
      moveAccounts(ids: $ids, beforeId: $before, afterId: $after, tab: $tab) {
        accounts { name position(tab: $tab) }
      }
    }`;
    const order = (accounts: { name: string; position: string }[]) =>
      [...accounts].sort((x, y) => (x.position < y.position ? -1 : 1)).map((x) => x.name);

    // D and E to the top on BATTLE, E first.
    let data = await run(ann, move, { ids: [e.id, d.id], after: a.id, tab: "BATTLE" });
    expect(order(data.moveAccounts.accounts)).toEqual(["E", "D", "A", "B", "C"]);
    // A and B between C and the end on TRADE.
    data = await run(ann, move, { ids: [a.id, b.id], before: c.id, after: d.id, tab: "TRADE" });
    expect(order(data.moveAccounts.accounts)).toEqual(["C", "A", "B", "D", "E"]);
    expect(await names(ann)).toEqual(["A", "B", "C", "D", "E"]);

    expect(await errorCode(ann, move, { ids: [], tab: "BATTLE" })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, move, { ids: [a.id, b.id], before: a.id })).toBe("BAD_USER_INPUT");
    const bobs = await addAccount(bob, { name: "X" });
    expect(await errorCode(bob, move, { ids: [bobs.id, a.id] })).toBe("NOT_FOUND");
  });
});

describe("notes", () => {
  const CREATE = `mutation ($id: ID!, $tab: NoteTab!, $text: String!, $priority: NotePriority) {
    createNote(accountId: $id, tab: $tab, text: $text, priority: $priority) {
      account { notes { id text tab priority done } }
      me { notes { text account { name } } }
    }
  }`;

  it("go on an account and into the feed, High first and done last", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    await run(ann, CREATE, { id: ash.id, tab: "GENERAL", text: "Use passes" });
    const first = await run(ann, CREATE, {
      id: misty.id,
      tab: "BATTLE",
      text: "Work on Fire types",
      priority: "HIGH",
    });
    expect(first.createNote.account.notes).toMatchObject([
      { text: "Work on Fire types", tab: "BATTLE", priority: "HIGH", done: false },
    ]);
    const feed = await run(ann, CREATE, { id: ash.id, tab: "GENERAL", text: "Newest" });
    expect(feed.createNote.me.notes.map((n: { text: string }) => n.text)).toEqual([
      "Work on Fire types",
      "Newest",
      "Use passes",
    ]);

    const noteId = first.createNote.account.notes[0].id;
    const done = await run(
      ann,
      `mutation ($id: ID!) { updateNote(id: $id, done: true) { me { notes { text done } } } }`,
      { id: noteId },
    );
    expect(done.updateNote.me.notes.at(-1)).toEqual({ text: "Work on Fire types", done: true });
  });

  it("have no tags by default, and can carry several", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const withTags = `mutation ($id: ID!, $tab: NoteTab!, $text: String!, $tagIds: [ID!]) {
      createNote(accountId: $id, tab: $tab, text: $text, tagIds: $tagIds) {
        account { notes { id text tags { name } } }
      }
    }`;
    const [medal, trade] = [await tagId(ann, "Medal"), await tagId(ann, "Trade")];
    await run(ann, withTags, { id: ash.id, tab: "TRADE", text: "Untagged" });
    const tagged = await run(ann, withTags, {
      id: ash.id,
      tab: "TRADE",
      // In the owner's tag order whatever order they're sent in, and only once each.
      text: "Send to Alt",
      tagIds: [medal, trade, medal],
    });
    const notes = tagged.createNote.account.notes;
    expect(notes[0]).toMatchObject({ tags: [{ name: "Trade" }, { name: "Medal" }] });
    expect(notes[1]).toMatchObject({ tags: [] });

    const retag = `mutation ($id: ID!, $tagIds: [ID!]) {
      updateNote(id: $id, tagIds: $tagIds) { account { notes { id tags { name } } } }
    }`;
    const retagged = await run(ann, retag, { id: notes[0].id, tagIds: [medal] });
    expect(retagged.updateNote.account.notes).toContainEqual({
      id: notes[0].id,
      tags: [{ name: "Medal" }],
    });

    // Someone else's tag, or a made-up id, isn't found.
    const bobsTag = await tagId(bob, "Medal");
    expect(await errorCode(ann, retag, { id: notes[0].id, tagIds: [bobsTag] })).toBe("NOT_FOUND");
    expect(await errorCode(ann, retag, { id: notes[0].id, tagIds: ["nope"] })).toBe("NOT_FOUND");
  });

  it("take a due date, which sorts them soonest first and can be cleared", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const create = `mutation ($id: ID!, $text: String!, $dueAt: String) {
      createNote(accountId: $id, tab: GENERAL, text: $text, dueAt: $dueAt) {
        me { notes { id text dueAt } }
      }
    }`;
    await run(ann, create, { id: ash.id, text: "No date" });
    await run(ann, create, { id: ash.id, text: "Later", dueAt: "2026-09-01T10:00:00-04:00" });
    const data = await run(ann, create, {
      id: ash.id,
      text: "Sooner",
      dueAt: "2026-08-08T19:00:00.000Z",
    });
    const notes = data.createNote.me.notes;
    expect(notes.map((n: { text: string }) => n.text)).toEqual(["Sooner", "Later", "No date"]);
    expect(notes[1].dueAt).toBe("2026-09-01T14:00:00.000Z");
    expect(await errorCode(ann, create, { id: ash.id, text: "x", dueAt: "soon" })).toBe(
      "BAD_USER_INPUT",
    );

    const update = `mutation ($id: ID!, $dueAt: String) {
      updateNote(id: $id, dueAt: $dueAt) { me { notes { text dueAt } } }
    }`;
    // Leaving dueAt out keeps it; null clears it.
    const kept = await run(
      ann,
      `mutation ($id: ID!) { updateNote(id: $id, text: "Sooner!") { me { notes { dueAt } } } }`,
      { id: notes[0].id },
    );
    expect(kept.updateNote.me.notes[0].dueAt).toBe("2026-08-08T19:00:00.000Z");
    const cleared = await run(ann, update, { id: notes[0].id, dueAt: null });
    expect(cleared.updateNote.me.notes).toContainEqual({ text: "Sooner!", dueAt: null });
  });

  /** Puts Charizard (id "slot-1") in Ash's Fire party, for notes to be on. */
  async function fireParty(accountId: string) {
    await run(
      ann,
      `mutation ($a: ID!, $members: [OwnedPokemonInput!]!) {
        setBattleParty(accountId: $a, type: FIRE, members: $members) { id }
      }`,
      { a: accountId, members: [{ pokemonId: "CHARIZARD", id: "slot-1" }] },
    );
  }

  const CREATE_AT = `mutation ($id: ID!, $tab: NoteTab!, $subTab: String, $pokemonId: String) {
    createNote(accountId: $id, tab: $tab, text: "x", subTab: $subTab, ownedPokemonId: $pokemonId) {
      account { notes { id tab subTab ownedPokemonId ownedPokemon { id pokemon { name } } } }
    }
  }`;
  const MOVE = `mutation ($id: ID!, $tab: NoteTab, $subTab: String, $pokemonId: String) {
    updateNote(id: $id, tab: $tab, subTab: $subTab, ownedPokemonId: $pokemonId) {
      account { notes { id tab subTab ownedPokemonId } }
    }
  }`;

  it("can be on a sub-tab and one Pokémon of a party, checked against the tab", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await fireParty(ash.id);
    await run(ann, CREATE_AT, { id: ash.id, tab: "TRADE", subTab: "BULK" });
    await run(ann, CREATE_AT, { id: ash.id, tab: "BATTLE", subTab: "FIRE" });
    const made = await run(ann, CREATE_AT, {
      id: ash.id,
      tab: "BATTLE",
      subTab: "FIRE",
      pokemonId: "slot-1",
    });
    const notes = made.createNote.account.notes;
    expect(notes).toContainEqual(
      expect.objectContaining({ tab: "TRADE", subTab: "BULK", ownedPokemonId: null }),
    );
    expect(notes).toContainEqual(
      expect.objectContaining({ tab: "BATTLE", subTab: "FIRE", ownedPokemonId: null }),
    );
    expect(notes).toContainEqual(
      expect.objectContaining({
        subTab: "FIRE",
        ownedPokemonId: "slot-1",
        ownedPokemon: { id: "slot-1", pokemon: { name: "Charizard" } },
      }),
    );
    for (const bad of [
      { tab: "TRADE", subTab: "FIRE" },
      { tab: "MEDALS", subTab: "BULK" },
      { tab: "BATTLE", subTab: "BULK" },
      { tab: "BATTLE", pokemonId: "slot-1" },
      { tab: "TRADE", subTab: "BULK", pokemonId: "slot-1" },
    ]) {
      expect(await errorCode(ann, CREATE_AT, { id: ash.id, ...bad })).toBe("BAD_USER_INPUT");
    }
  });

  it("moves between tabs, sub-tabs and Pokémon, dropping what no longer fits", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await fireParty(ash.id);
    const made = await run(ann, CREATE_AT, {
      id: ash.id,
      tab: "BATTLE",
      subTab: "FIRE",
      pokemonId: "slot-1",
    });
    const id = made.createNote.account.notes[0].id;
    const at = async (vars: Record<string, unknown>) =>
      (await run(ann, MOVE, { id, ...vars })).updateNote.account.notes[0];

    // A new tab drops the sub-tab and the Pokémon.
    expect(await at({ tab: "TRADE" })).toMatchObject({
      tab: "TRADE",
      subTab: null,
      ownedPokemonId: null,
    });
    expect(await at({ subTab: "BULK" })).toMatchObject({ tab: "TRADE", subTab: "BULK" });
    // Back on a party and its Pokémon, in one go.
    expect(await at({ tab: "BATTLE", subTab: "FIRE", pokemonId: "slot-1" })).toMatchObject({
      tab: "BATTLE",
      subTab: "FIRE",
      ownedPokemonId: "slot-1",
    });
    // A new sub-tab drops the Pokémon; it must be in that type's party.
    expect(await at({ subTab: "WATER" })).toMatchObject({ subTab: "WATER", ownedPokemonId: null });
    expect(await errorCode(ann, MOVE, { id, pokemonId: "slot-1" })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, MOVE, { id, subTab: "FIRE", pokemonId: "nope" })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(ann, MOVE, { id, subTab: "BULK" })).toBe("BAD_USER_INPUT");
    // Editing the text leaves where it is alone.
    await run(ann, `mutation ($id: ID!) { updateNote(id: $id, text: "y") { me { id } } }`, { id });
    expect(await at({})).toMatchObject({ tab: "BATTLE", subTab: "WATER" });
  });

  it("works out the party of a Pokémon note saved before sub-tabs", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await fireParty(ash.id);
    await NoteModel.create({
      ownerId: ann,
      accountId: ash.id,
      tab: "BATTLE",
      text: "Old",
      ownedPokemonId: "slot-1",
    });
    const data = await run(
      ann,
      `{ me { accounts { notes { subTab ownedPokemon { pokemonId } } } } }`,
    );
    expect(data.me.accounts[0].notes).toEqual([
      { subTab: "FIRE", ownedPokemon: { pokemonId: "CHARIZARD" } },
    ]);
  });

  it("edit and delete, refusing empty text", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const created = await run(ann, CREATE, { id: ash.id, tab: "UNOWN", text: "Need F" });
    const id = created.createNote.account.notes[0].id;
    const edit = `mutation ($id: ID!, $text: String, $priority: NotePriority) { updateNote(id: $id, text: $text, priority: $priority) { account { notes { text priority } } } }`;
    const edited = await run(ann, edit, { id, text: "Need F and G", priority: "HIGH" });
    expect(edited.updateNote.account.notes).toEqual([{ text: "Need F and G", priority: "HIGH" }]);
    expect(await errorCode(ann, edit, { id, text: "  " })).toBe("BAD_USER_INPUT");
    const deleted = await run(
      ann,
      `mutation ($id: ID!) { deleteNote(id: $id) { account { notes { id } } me { notes { id } } } }`,
      { id },
    );
    expect(deleted.deleteNote).toEqual({ account: { notes: [] }, me: { notes: [] } });
  });
});

describe("note tags", () => {
  const TAGS = `{ me { noteTags { id name color textColor } } }`;
  const CREATE_TAG = `mutation ($name: String!, $color: String!) {
    createNoteTag(name: $name, color: $color) { noteTags { name color textColor } }
  }`;

  it("start as the default ones, added only once", async () => {
    const [first, second] = await Promise.all([run(ann, TAGS), run(ann, TAGS)]);
    expect(first.me.noteTags.map((t: { name: string }) => t.name)).toEqual([
      "Trade",
      "Power Up",
      "Medal",
      "Trade to Main",
      "Trade to Alt",
      "Special Research",
      "Needs TM",
      "Needs Elite TM",
      "Evolve Community Day",
      "Other",
    ]);
    expect(second.me.noteTags).toHaveLength(10);
    expect(first.me.noteTags[0]).toMatchObject({ color: "#2563eb", textColor: "#ffffff" });
    expect(await NoteTagModel.countDocuments({ ownerId: ann })).toBe(10);

    // Deleting them all leaves none.
    for (const tag of first.me.noteTags) {
      await run(ann, `mutation ($id: ID!) { deleteNoteTag(id: $id) { id } }`, { id: tag.id });
    }
    expect((await run(ann, TAGS)).me.noteTags).toEqual([]);
  });

  it("are made from notes' old categories", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const raw = (category: string) =>
      NoteModel.collection.insertOne({
        ownerId: new mongoose.Types.ObjectId(ann),
        accountId: new mongoose.Types.ObjectId(ash.id),
        tab: "GENERAL",
        text: category,
        priority: "NORMAL",
        category,
        done: false,
        ownedPokemonId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    await raw("TRADE_TO_ALT");
    await raw("NONE");
    const { me } = await run(ann, `{ me { notes { text tags { name } } } }`);
    expect(me.notes).toContainEqual({ text: "TRADE_TO_ALT", tags: [{ name: "Trade to Alt" }] });
    expect(me.notes).toContainEqual({ text: "NONE", tags: [] });
    expect(await NoteModel.countDocuments({ category: { $exists: true } })).toBe(0);
  });

  it("can be created, renamed, recolored and deleted, coming off every note", async () => {
    const created = await run(ann, CREATE_TAG, { name: " Raid ", color: "#FDE047" });
    expect(created.createNoteTag.noteTags.at(-1)).toEqual({
      name: "Raid",
      color: "#fde047",
      textColor: "#000000",
    });
    expect(await errorCode(ann, CREATE_TAG, { name: "raid", color: "#000000" })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(ann, CREATE_TAG, { name: "Pink", color: "pink" })).toBe(
      "BAD_USER_INPUT",
    );
    const raid = await tagId(ann, "Raid");

    const update = `mutation ($id: ID!, $name: String, $color: String) {
      updateNoteTag(id: $id, name: $name, color: $color) { id name color }
    }`;
    expect((await run(ann, update, { id: raid, name: "Raids" })).updateNoteTag).toEqual({
      id: raid,
      name: "Raids",
      color: "#fde047",
    });
    expect((await run(ann, update, { id: raid, color: "#123456" })).updateNoteTag.color).toBe(
      "#123456",
    );
    expect(await errorCode(ann, update, { id: raid, name: "trade" })).toBe("BAD_USER_INPUT");
    expect(await errorCode(bob, update, { id: raid, name: "Mine" })).toBe("NOT_FOUND");

    const ash = await addAccount(ann, { name: "Ash" });
    const trade = await tagId(ann, "Trade");
    await run(
      ann,
      `mutation ($id: ID!, $tagIds: [ID!]) {
        createNote(accountId: $id, tab: GENERAL, text: "x", tagIds: $tagIds) { me { id } }
      }`,
      { id: ash.id, tagIds: [raid, trade] },
    );
    const del = `mutation ($id: ID!) {
      deleteNoteTag(id: $id) { noteTags { name } notes { tags { name } } }
    }`;
    expect(await errorCode(bob, del, { id: raid })).toBe("NOT_FOUND");
    const deleted = await run(ann, del, { id: raid });
    expect(deleted.deleteNoteTag.notes).toEqual([{ tags: [{ name: "Trade" }] }]);
    expect(deleted.deleteNoteTag.noteTags).not.toContainEqual({ name: "Raids" });
  });

  it("stop at the limit", async () => {
    for (let i = 0; i < 40; i++) {
      await run(ann, CREATE_TAG, { name: `Tag ${i}`, color: "#000000" });
    }
    expect(await errorCode(ann, CREATE_TAG, { name: "One more", color: "#000000" })).toBe(
      "BAD_USER_INPUT",
    );
  });
});

describe("home settings", () => {
  const SETTINGS = `{ me { homeSettings { hiddenSections hiddenTabs hiddenTagIds } } }`;
  const SAVE = `mutation ($sections: [HomeSection!]!, $tabs: [NoteTab!]!, $tags: [ID!]!) {
    updateHomeSettings(hiddenSections: $sections, hiddenTabs: $tabs, hiddenTagIds: $tags) {
      homeSettings { hiddenSections hiddenTabs hiddenTagIds }
    }
  }`;

  it("show everything until changed, and keep only the owner's tags", async () => {
    expect((await run(ann, SETTINGS)).me.homeSettings).toEqual({
      hiddenSections: [],
      hiddenTabs: [],
      hiddenTagIds: [],
    });
    const trade = await tagId(ann, "Trade");
    const bobs = await tagId(bob, "Trade");
    const saved = await run(ann, SAVE, {
      sections: ["ACCOUNTS", "ACCOUNTS", "GYMS"],
      tabs: ["GYMS"],
      tags: [trade, bobs, "not-an-id"],
    });
    expect(saved.updateHomeSettings.homeSettings).toEqual({
      hiddenSections: ["ACCOUNTS", "GYMS"],
      hiddenTabs: ["GYMS"],
      hiddenTagIds: [trade],
    });
    expect((await run(ann, SETTINGS)).me.homeSettings.hiddenTabs).toEqual(["GYMS"]);
    // Bob's are his own.
    expect((await run(bob, SETTINGS)).me.homeSettings.hiddenTabs).toEqual([]);
  });

  it("forget a deleted tag", async () => {
    const trade = await tagId(ann, "Trade");
    const medal = await tagId(ann, "Medal");
    await run(ann, SAVE, { sections: [], tabs: [], tags: [trade, medal] });
    const deleted = await run(
      ann,
      `mutation ($id: ID!) { deleteNoteTag(id: $id) { homeSettings { hiddenTagIds } } }`,
      { id: trade },
    );
    expect(deleted.deleteNoteTag.homeSettings.hiddenTagIds).toEqual([medal]);
    // Deleting a tag before any settings were saved works too.
    await run(bob, `mutation ($id: ID!) { deleteNoteTag(id: $id) { id } }`, {
      id: await tagId(bob, "Trade"),
    });
  });

  it("need signing in", async () => {
    expect(await errorCode(null, SAVE, { sections: [], tabs: [], tags: [] })).toBe(
      "UNAUTHENTICATED",
    );
  });
});

describe("lucky friends", () => {
  const SET = `mutation ($a: ID!, $b: ID!, $lucky: Boolean!) {
    setLucky(accountId: $a, otherAccountId: $b, lucky: $lucky) { luckyPairs { accountIds } }
  }`;
  const pairs = async (userId: string) =>
    (await run(userId, `{ me { luckyPairs { accountIds } } }`)).me.luckyPairs.map(
      (p: { accountIds: string[] }) => [...p.accountIds].sort().join("+"),
    );

  it("are one pair whichever way round, many per account, and can be unset", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    const brock = await addAccount(ann, { name: "Brock" });
    await run(ann, SET, { a: ash.id, b: misty.id, lucky: true });
    // The same pair the other way round, and twice at once, is still one pair.
    await Promise.all([
      run(ann, SET, { a: misty.id, b: ash.id, lucky: true }),
      run(ann, SET, { a: misty.id, b: ash.id, lucky: true }),
    ]);
    await run(ann, SET, { a: ash.id, b: brock.id, lucky: true });
    const key = (x: string, y: string) => [x, y].sort().join("+");
    expect((await pairs(ann)).sort()).toEqual(
      [key(ash.id, misty.id), key(ash.id, brock.id)].sort(),
    );

    const data = await run(ann, SET, { a: misty.id, b: ash.id, lucky: false });
    expect(data.setLucky.luckyPairs).toHaveLength(1);
    // Unsetting a pair that isn't lucky is fine.
    await run(ann, SET, { a: misty.id, b: brock.id, lucky: false });
    expect(await pairs(ann)).toEqual([key(ash.id, brock.id)]);
  });

  it("refuse an account with itself, and go when an account is deleted", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    expect(await errorCode(ann, SET, { a: ash.id, b: ash.id, lucky: true })).toBe("BAD_USER_INPUT");
    await run(ann, SET, { a: ash.id, b: misty.id, lucky: true });
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: misty.id });
    expect(await pairs(ann)).toEqual([]);
  });

  it("only join the caller's own accounts", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const brock = await addAccount(bob, { name: "Brock" });
    expect(await errorCode(ann, SET, { a: ash.id, b: brock.id, lucky: true })).toBe("NOT_FOUND");
    expect(await errorCode(bob, SET, { a: brock.id, b: ash.id, lucky: true })).toBe("NOT_FOUND");
    expect(await pairs(ann)).toEqual([]);
    expect(await pairs(bob)).toEqual([]);
  });
});

describe("battle parties", () => {
  const SET = `mutation ($a: ID!, $type: BattlePartyType!, $members: [OwnedPokemonInput!]!, $rating: BattleRating) {
    setBattleParty(accountId: $a, type: $type, members: $members, rating: $rating) {
      id battleParties { id type rating members { pokemonId shadow purified xxs xxl mega dynamax gigantamax pokemon { name form } } }
    }
  }`;
  const parties = async (userId: string) =>
    (
      await run(
        userId,
        `{ me { accounts { name battleParties { type rating members { pokemonId } } } } }`,
      )
    ).me.accounts;

  it("are saved per account and type, in type order, with each Pokémon's tags", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, SET, {
      a: ash.id,
      type: "WATER",
      members: [{ pokemonId: "SQUIRTLE" }],
      rating: "D",
    });
    const data = await run(ann, SET, {
      a: ash.id,
      type: "FIRE",
      members: [
        { pokemonId: "CHARIZARD", mega: true, xxl: true },
        { pokemonId: "HO_OH", shadow: true, xxs: true },
        { pokemonId: "GONE_FROM_THE_GAME" },
      ],
      rating: "B",
    });
    const [fire, water] = data.setBattleParty.battleParties;
    expect(water).toMatchObject({ type: "WATER", rating: "D" });
    expect(fire).toMatchObject({ id: `${ash.id}:FIRE`, type: "FIRE", rating: "B" });
    expect(fire.members[0]).toEqual({
      pokemonId: "CHARIZARD",
      shadow: false,
      purified: false,
      xxs: false,
      xxl: true,
      mega: true,
      dynamax: false,
      gigantamax: false,
      pokemon: { name: "Charizard", form: null },
    });
    expect(fire.members[1]).toMatchObject({
      pokemonId: "HO_OH",
      shadow: true,
      xxs: true,
      xxl: false,
    });
    // An id the Pokémon list doesn't know still shows, without its details.
    expect(fire.members[2]).toMatchObject({ pokemonId: "GONE_FROM_THE_GAME", pokemon: null });

    // Saving again replaces the party; emptying an unrated one removes it.
    await run(ann, SET, { a: ash.id, type: "FIRE", members: [{ pokemonId: "CHARMANDER" }] });
    expect(await parties(ann)).toEqual([
      {
        name: "Ash",
        battleParties: [
          { type: "FIRE", rating: null, members: [{ pokemonId: "CHARMANDER" }] },
          { type: "WATER", rating: "D", members: [{ pokemonId: "SQUIRTLE" }] },
        ],
      },
    ]);
    await run(ann, SET, { a: ash.id, type: "FIRE", members: [] });
    expect(await BattlePartyModel.countDocuments({ type: "FIRE" })).toBe(0);
    // A rating alone keeps it.
    await run(ann, SET, { a: ash.id, type: "WATER", members: [], rating: "S" });
    expect((await parties(ann))[0].battleParties).toEqual([
      { type: "WATER", rating: "S", members: [] },
    ]);
  });

  it("reads a rating from before the S–D ranks as not rated", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await BattlePartyModel.collection.insertOne({
      ownerId: new mongoose.Types.ObjectId(ann),
      accountId: new mongoose.Types.ObjectId(ash.id),
      type: "FIRE",
      members: [{ pokemonId: "CHARMANDER" }],
      rating: "STRONG",
    });
    expect((await parties(ann))[0].battleParties).toEqual([
      { type: "FIRE", rating: null, members: [{ pokemonId: "CHARMANDER" }] },
    ]);
  });

  it("keeps a Generic party, of any types, after the 18 type parties", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, SET, {
      a: ash.id,
      type: "GENERIC",
      members: [{ pokemonId: "MEWTWO" }, { pokemonId: "SQUIRTLE" }],
      rating: "A",
    });
    await run(ann, SET, { a: ash.id, type: "FAIRY", members: [{ pokemonId: "CLEFAIRY" }] });
    expect((await parties(ann))[0].battleParties).toEqual([
      { type: "FAIRY", rating: null, members: [{ pokemonId: "CLEFAIRY" }] },
      {
        type: "GENERIC",
        rating: "A",
        members: [{ pokemonId: "MEWTWO" }, { pokemonId: "SQUIRTLE" }],
      },
    ]);
  });

  it("keeps a member's own id across saves, for notes to attach to", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const WITH_ID = `mutation ($a: ID!, $type: BattlePartyType!, $members: [OwnedPokemonInput!]!) {
      setBattleParty(accountId: $a, type: $type, members: $members) {
        battleParties { members { pokemonId id } }
      }
    }`;
    await run(ann, WITH_ID, {
      a: ash.id,
      type: "FIRE",
      members: [{ pokemonId: "CHARIZARD", id: "slot-1" }],
    });
    const saved = await run(ann, WITH_ID, {
      a: ash.id,
      type: "FIRE",
      members: [{ pokemonId: "CHARIZARD", id: "slot-1", mega: true }],
    });
    expect(saved.setBattleParty.battleParties[0].members).toEqual([
      { pokemonId: "CHARIZARD", id: "slot-1" },
    ]);
  });

  it("refuses more than six Pokémon, clashing tags and made-up ids", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const seven = Array.from({ length: 7 }, () => ({ pokemonId: "CHARMANDER" }));
    for (const members of [
      seven,
      [{ pokemonId: "HO_OH", shadow: true, purified: true }],
      [{ pokemonId: "HO_OH", xxs: true, xxl: true }],
      [{ pokemonId: "charizard; drop" }],
    ])
      expect(await errorCode(ann, SET, { a: ash.id, type: "FIRE", members })).toBe(
        "BAD_USER_INPUT",
      );
    expect(await BattlePartyModel.countDocuments()).toBe(0);
  });

  it("are deleted with their account, and private to their owner", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    for (const a of [ash.id, misty.id])
      await run(ann, SET, { a, type: "ICE", members: [{ pokemonId: "LAPRAS" }] });
    await run(
      ann,
      `mutation ($id: ID!) { setLucky(accountId: $id, otherAccountId: "${misty.id}", lucky: true) { id } }`,
      {
        id: ash.id,
      },
    );

    expect(
      await errorCode(bob, SET, { a: ash.id, type: "ICE", members: [{ pokemonId: "SQUIRTLE" }] }),
    ).toBe("NOT_FOUND");
    expect(await parties(bob)).toEqual([]);

    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id });
    expect(await BattlePartyModel.find().lean()).toMatchObject([{ type: "ICE" }]);
    expect(await BattlePartyModel.countDocuments({ accountId: ash.id })).toBe(0);
    expect(await LuckyPairModel.countDocuments()).toBe(0);
  });
});

describe("pokemon details", () => {
  const SET = `mutation ($a: ID!, $members: [OwnedPokemonInput!]!) {
    setBattleParty(accountId: $a, type: FIRE, members: $members) {
      battleParties { members { pokemonId level cp ivAttack ivDefense ivStamina fastMove chargedMove chargedMove2 locationCard } }
    }
  }`;

  it("keeps a party member's level, CP, IVs and moves", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const charizard = {
      pokemonId: "CHARIZARD",
      level: 40.5,
      cp: 2920,
      ivAttack: 15,
      ivDefense: 14,
      ivStamina: 13,
      fastMove: "FIRE_SPIN_FAST",
      chargedMove: "BLAST_BURN",
      chargedMove2: " Dragon Claw ",
      locationCard: "lc_GoFest2024_madrid",
    };
    const data = await run(ann, SET, { a: ash.id, members: [charizard, { pokemonId: "HO_OH" }] });
    const [first, second] = data.setBattleParty.battleParties[0].members;
    expect(first).toEqual({ ...charizard, chargedMove2: "Dragon Claw" });
    expect(second).toMatchObject({
      pokemonId: "HO_OH",
      level: null,
      cp: null,
      fastMove: null,
      locationCard: null,
    });
  });

  it("refuses details out of range", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    for (const bad of [
      { level: 0.5 },
      { level: 40.25 },
      { level: 52 },
      { ivAttack: 16 },
      { ivDefense: -1 },
      { cp: 5 },
      { cp: 20000 },
      { fastMove: "x".repeat(41) },
      { locationCard: "lc_not_a_real_card" },
    ])
      expect(
        await errorCode(ann, SET, { a: ash.id, members: [{ pokemonId: "CHARIZARD", ...bad }] }),
      ).toBe("BAD_USER_INPUT");
  });

  it("keeps trade entries with different details apart", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const ADD = `mutation ($a: ID!, $p: OwnedPokemonInput!) {
      addTradeFodder(accountId: $a, pokemon: $p) { tradeFodder { quantity pokemon { ivAttack } } }
    }`;
    const hundo = { pokemonId: "MEWTWO", ivAttack: 15, ivDefense: 15, ivStamina: 15 };
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "MEWTWO" } });
    await run(ann, ADD, { a: ash.id, p: hundo });
    const data = await run(ann, ADD, { a: ash.id, p: hundo });
    expect(data.addTradeFodder.tradeFodder).toEqual([
      { quantity: 1, pokemon: { ivAttack: null } },
      { quantity: 2, pokemon: { ivAttack: 15 } },
    ]);
  });
});

describe("trade fodder", () => {
  const ENTRY = `id accountId quantity note pokemon { pokemonId shiny lucky purified background pokemon { name } }`;
  const ADD = `mutation ($a: ID!, $p: OwnedPokemonInput!, $q: Int, $note: String) {
    addTradeFodder(accountId: $a, pokemon: $p, quantity: $q, note: $note) { tradeFodder { ${ENTRY} } }
  }`;
  const UPDATE = `mutation ($id: ID!, $p: OwnedPokemonInput, $q: Int, $note: String) {
    updateTradeFodder(id: $id, pokemon: $p, quantity: $q, note: $note) { tradeFodder { ${ENTRY} } }
  }`;
  const list = async (userId: string) =>
    (await run(userId, `{ me { tradeFodder { ${ENTRY} } } }`)).me.tradeFodder;

  it("adds to the quantity of the same Pokémon with the same tags", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "MEWTWO", shiny: true }, note: "Hundo" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "MEWTWO", shiny: true }, q: 2, note: "x" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "MEWTWO" } });
    await run(ann, ADD, { a: misty.id, p: { pokemonId: "MEWTWO", shiny: true } });
    // Two adds at once both land.
    await Promise.all([
      run(ann, ADD, { a: misty.id, p: { pokemonId: "EEVEE", lucky: true } }),
      run(ann, ADD, { a: misty.id, p: { pokemonId: "EEVEE", lucky: true } }),
    ]);

    const entries = await list(ann);
    expect(
      entries.map((e: Data) => [e.accountId, e.pokemon.pokemonId, e.pokemon.shiny, e.quantity]),
    ).toEqual([
      [ash.id, "MEWTWO", true, 3],
      [ash.id, "MEWTWO", false, 1],
      [misty.id, "MEWTWO", true, 1],
      [misty.id, "EEVEE", false, 2],
    ]);
    // The second note goes under the first; the Pokémon's details come along.
    expect(entries[0]).toMatchObject({
      note: "Hundo\nx",
      pokemon: { pokemon: { name: "Mewtwo" } },
    });
    expect(entries[3].pokemon.lucky).toBe(true);
  });

  it("joins the notes when the same Pokémon is added again", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const add = (pokemonId: string, note?: string) =>
      run(ann, ADD, { a: ash.id, p: { pokemonId }, note });
    const noteOf = async (pokemonId: string) =>
      (await list(ann)).find((e: Data) => e.pokemon.pokemonId === pokemonId).note;

    // No note yet: the new one is used.
    await add("EEVEE");
    await add("EEVEE", "For Misty");
    expect(await noteOf("EEVEE")).toBe("For Misty");
    // No new note, or the same one: unchanged.
    await add("EEVEE");
    await add("EEVEE", "For Misty");
    expect(await noteOf("EEVEE")).toBe("For Misty");
    // Too long together: cut to the maximum.
    await add("MEWTWO", "a".repeat(400));
    await add("MEWTWO", "b".repeat(200));
    expect(await noteOf("MEWTWO")).toBe(`${"a".repeat(400)}\n${"b".repeat(99)}`);
  });

  it("refuses shadow and mega, bad quantities and long notes", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    for (const vars of [
      { p: { pokemonId: "MEWTWO", shadow: true } },
      { p: { pokemonId: "MEWTWO", mega: true } },
      { p: { pokemonId: "MEWTWO" }, q: 0 },
      { p: { pokemonId: "MEWTWO" }, q: 10000 },
      { p: { pokemonId: "MEWTWO" }, note: "x".repeat(501) },
      { p: { pokemonId: "not an id" } },
    ])
      expect(await errorCode(ann, ADD, { a: ash.id, ...vars })).toBe("BAD_USER_INPUT");
    expect(await TradeFodderModel.countDocuments()).toBe(0);
  });

  it("keeps XXS and XXL as separate entries, and never both on one", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const SIZED = `mutation ($a: ID!, $p: OwnedPokemonInput!) {
      addTradeFodder(accountId: $a, pokemon: $p) { tradeFodder { quantity pokemon { pokemonId xxs xxl } } }
    }`;
    await run(ann, SIZED, { a: ash.id, p: { pokemonId: "WAILORD", xxl: true } });
    await run(ann, SIZED, { a: ash.id, p: { pokemonId: "WAILORD", xxl: true } });
    await run(ann, SIZED, { a: ash.id, p: { pokemonId: "WAILORD", xxs: true } });
    const data = await run(ann, SIZED, { a: ash.id, p: { pokemonId: "WAILORD" } });
    expect(
      data.addTradeFodder.tradeFodder.map((e: Data) => [e.pokemon.xxs, e.pokemon.xxl, e.quantity]),
    ).toEqual([
      [false, true, 2],
      [true, false, 1],
      [false, false, 1],
    ]);
    expect(
      await errorCode(ann, SIZED, { a: ash.id, p: { pokemonId: "WAILORD", xxs: true, xxl: true } }),
    ).toBe("BAD_USER_INPUT");
  });

  it("edits quantity, note and tags, merging into a matching entry", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "EEVEE", shiny: true }, q: 2 });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "EEVEE" }, note: "Plain" });
    const [shiny, plain] = await list(ann);

    let data = await run(ann, UPDATE, { id: plain.id, q: 5, note: " Spare " });
    expect(data.updateTradeFodder.tradeFodder[1]).toMatchObject({ quantity: 5, note: "Spare" });

    // Tagging the plain one shiny folds it into the shiny entry.
    data = await run(ann, UPDATE, { id: plain.id, p: { pokemonId: "EEVEE", shiny: true } });
    expect(data.updateTradeFodder.tradeFodder).toMatchObject([
      { id: shiny.id, quantity: 7, note: "Spare", pokemon: { shiny: true } },
    ]);

    // Another tag just changes it; a different Pokémon or a shadow one is refused.
    data = await run(ann, UPDATE, {
      id: shiny.id,
      p: { pokemonId: "EEVEE", shiny: true, background: true },
    });
    expect(data.updateTradeFodder.tradeFodder[0].pokemon).toMatchObject({ background: true });
    expect(await errorCode(ann, UPDATE, { id: shiny.id, p: { pokemonId: "MEW" } })).toBe(
      "BAD_USER_INPUT",
    );
    expect(
      await errorCode(ann, UPDATE, { id: shiny.id, p: { pokemonId: "EEVEE", shadow: true } }),
    ).toBe("BAD_USER_INPUT");

    await run(ann, `mutation ($id: ID!) { deleteTradeFodder(id: $id) { id } }`, { id: shiny.id });
    expect(await list(ann)).toEqual([]);
  });

  it("has the Background tag whenever it has a background", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const locationCard = "lc_GoFest2024_madrid";
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "EEVEE", locationCard } });
    const tags = async () => (await list(ann)).map((e: Data) => e.pokemon.background);
    expect(await tags()).toEqual([true]);
    // Saved while the tag could be turned off by itself.
    await TradeFodderModel.updateOne({ accountId: ash.id }, { "pokemon.background": false });
    expect(await tags()).toEqual([true]);
    // Taking the background off takes the tag off.
    const [eevee] = await list(ann);
    await run(ann, UPDATE, { id: eevee.id, p: { pokemonId: "EEVEE" } });
    expect(await tags()).toEqual([false]);
  });

  it("switches costume on an entry, but not to another form or Pokémon", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "PIKACHU" } });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "PIKACHU_POP_STAR", shiny: true } });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "RAICHU" } });
    const [plain, popStar, raichu] = await list(ann);

    let data = await run(ann, UPDATE, { id: plain.id, p: { pokemonId: "PIKACHU_FALL_2019" } });
    expect(data.updateTradeFodder.tradeFodder[0].pokemon).toMatchObject({
      pokemonId: "PIKACHU_FALL_2019",
      pokemon: { name: "Pikachu" },
    });
    // Back out of a costume, into one matching another entry: the two merge.
    data = await run(ann, UPDATE, { id: popStar.id, p: { pokemonId: "PIKACHU_FALL_2019" } });
    expect(data.updateTradeFodder.tradeFodder.map((e: Data) => e.pokemon.pokemonId)).toEqual([
      "PIKACHU_FALL_2019",
      "RAICHU",
    ]);
    expect(data.updateTradeFodder.tradeFodder[0].quantity).toBe(2);
    for (const [id, pokemonId] of [
      [plain.id, "RAICHU"],
      [raichu.id, "RAICHU_ALOLA"],
      [raichu.id, "PIKACHU"],
    ])
      expect(await errorCode(ann, UPDATE, { id, p: { pokemonId } })).toBe("BAD_USER_INPUT");
  });

  it("are deleted with their account, and private to their owner", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "LAPRAS" } });
    await run(ann, ADD, { a: misty.id, p: { pokemonId: "LAPRAS" } });
    const [entry] = await list(ann);

    for (const [source, vars] of [
      [ADD, { a: ash.id, p: { pokemonId: "SQUIRTLE" } }],
      [UPDATE, { id: entry.id, q: 9 }],
      [`mutation ($id: ID!) { deleteTradeFodder(id: $id) { id } }`, { id: entry.id }],
    ] as [string, object][])
      expect(await errorCode(bob, source, vars)).toBe("NOT_FOUND");
    expect(await list(bob)).toEqual([]);

    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id });
    expect((await list(ann)).map((e: Data) => [e.accountId, e.quantity])).toEqual([[misty.id, 1]]);
  });

  it("keeps bulk entries apart: only on the Bulk page, merged only with each other", async () => {
    const BULK_ADD = `mutation ($a: ID!, $p: OwnedPokemonInput!, $q: Int) {
      addTradeFodder(accountId: $a, pokemon: $p, quantity: $q, bulk: true) {
        bulkTradeFodder { ${ENTRY} }
      }
    }`;
    const bulkList = async (userId: string) =>
      (await run(userId, `{ me { bulkTradeFodder { ${ENTRY} pokemon { level } } } }`)).me
        .bulkTradeFodder;
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "PIDGEY" } });
    await run(ann, BULK_ADD, { a: ash.id, p: { pokemonId: "PIDGEY", level: 20 } });
    await run(ann, BULK_ADD, { a: ash.id, p: { pokemonId: "PIDGEY", level: 20 }, q: 2 });
    await run(ann, BULK_ADD, { a: ash.id, p: { pokemonId: "PIDGEY", level: 25.5 } });
    // The same Pokémon with no details on both pages stays two entries.
    await run(ann, BULK_ADD, { a: ash.id, p: { pokemonId: "PIDGEY" } });

    expect((await list(ann)).map((e: Data) => [e.pokemon.pokemonId, e.quantity])).toEqual([
      ["PIDGEY", 1],
    ]);
    const bulk = await bulkList(ann);
    expect(bulk.map((e: Data) => [e.pokemon.level, e.quantity])).toEqual([
      [20, 3],
      [25.5, 1],
      [null, 1],
    ]);

    // Editing a bulk entry to match another bulk one merges them, never into the regular one.
    await run(ann, UPDATE, { id: bulk[2].id, p: { pokemonId: "PIDGEY", level: 25.5 } });
    expect((await bulkList(ann)).map((e: Data) => [e.pokemon.level, e.quantity])).toEqual([
      [20, 3],
      [25.5, 2],
    ]);
    expect(await list(ann)).toHaveLength(1);

    expect(await bulkList(bob)).toEqual([]);
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id });
    expect(await TradeFodderModel.countDocuments()).toBe(0);
  });

  it("keeps each account's own order, set by reorderTradeFodder", async () => {
    const REORDER = `mutation ($ids: [ID!]!, $bulk: Boolean) {
      reorderTradeFodder(ids: $ids, bulk: $bulk) { tradeFodder { id } }
    }`;
    const ADD_AT = `mutation ($a: ID!, $p: OwnedPokemonInput!, $position: Float, $bulk: Boolean) {
      addTradeFodder(accountId: $a, pokemon: $p, position: $position, bulk: $bulk) { id }
    }`;
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    for (const pokemonId of ["EEVEE", "MEWTWO", "PIKACHU"])
      await run(ann, ADD, { a: ash.id, p: { pokemonId } });
    await run(ann, ADD, { a: misty.id, p: { pokemonId: "LAPRAS" } });
    await run(ann, ADD_AT, { a: ash.id, p: { pokemonId: "PIDGEY" }, bulk: true });
    const orderOf = async (accountId: string) =>
      (
        await run(ann, `{ me { tradeFodder { accountId position pokemon { pokemonId } } } }`)
      ).me.tradeFodder
        .filter((e: Data) => e.accountId === accountId)
        .map((e: Data) => e.pokemon.pokemonId);
    const idOf = async (pokemonId: string) =>
      (await list(ann)).find((e: Data) => e.pokemon.pokemonId === pokemonId).id;
    const [eevee, mewtwo, pikachu, lapras] = await Promise.all(
      ["EEVEE", "MEWTWO", "PIKACHU", "LAPRAS"].map(idOf),
    );

    // Never dragged: oldest first.
    expect(await orderOf(ash.id)).toEqual(["EEVEE", "MEWTWO", "PIKACHU"]);
    await run(ann, REORDER, { ids: [pikachu, eevee, mewtwo] });
    expect(await orderOf(ash.id)).toEqual(["PIKACHU", "EEVEE", "MEWTWO"]);
    expect(await orderOf(misty.id)).toEqual(["LAPRAS"]);
    // The ones left out keep their order after the ones listed.
    await run(ann, REORDER, { ids: [mewtwo] });
    expect(await orderOf(ash.id)).toEqual(["MEWTWO", "PIKACHU", "EEVEE"]);

    // A new one goes last; adding to one keeps its place; `position` puts a new one there (Undo).
    await run(ann, ADD, { a: ash.id, p: { pokemonId: "SQUIRTLE" } });
    await run(ann, ADD_AT, { a: ash.id, p: { pokemonId: "EEVEE" }, position: 0 });
    await run(ann, ADD_AT, { a: ash.id, p: { pokemonId: "CHARMANDER" }, position: 1.5 });
    expect(await orderOf(ash.id)).toEqual(["MEWTWO", "PIKACHU", "CHARMANDER", "EEVEE", "SQUIRTLE"]);

    // Several accounts at once (a drag while sorted another way saves every account's order).
    const charmander = await idOf("CHARMANDER");
    const squirtle = await idOf("SQUIRTLE");
    await run(ann, ADD, { a: misty.id, p: { pokemonId: "PSYDUCK" } });
    const psyduck = await idOf("PSYDUCK");
    await run(ann, REORDER, {
      ids: [psyduck, lapras, squirtle, eevee, charmander, pikachu, mewtwo],
    });
    expect(await orderOf(ash.id)).toEqual(["SQUIRTLE", "EEVEE", "CHARMANDER", "PIKACHU", "MEWTWO"]);
    expect(await orderOf(misty.id)).toEqual(["PSYDUCK", "LAPRAS"]);

    // A bulk entry (without `bulk`), a regular one with it, a repeat, nothing, a bad id, or
    // someone else's entry is refused.
    const bulkId = (await run(ann, `{ me { bulkTradeFodder { id } } }`)).me.bulkTradeFodder[0].id;
    expect(await errorCode(ann, REORDER, { ids: [bulkId] })).toBe("NOT_FOUND");
    expect(await errorCode(ann, REORDER, { ids: [lapras], bulk: true })).toBe("NOT_FOUND");
    expect(await errorCode(ann, REORDER, { ids: [] })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, REORDER, { ids: ["nope"] })).toBe("NOT_FOUND");
    expect(await errorCode(ann, REORDER, { ids: [eevee, eevee] })).toBe("BAD_USER_INPUT");
    expect(await errorCode(bob, REORDER, { ids: [eevee] })).toBe("NOT_FOUND");
    // The Bulk page's own order.
    expect(
      (await run(ann, REORDER, { ids: [bulkId], bulk: true })).reorderTradeFodder,
    ).toBeTruthy();
  });
});

describe("gyms", () => {
  const GYM = `id accountId latitude longitude name addedAt`;
  const ADD = `mutation ($ids: [ID!]!, $input: GymInput!) {
    addGym(accountIds: $ids, input: $input) { gyms { ${GYM} } }
  }`;
  const UPDATE = `mutation ($id: ID!, $input: GymInput!) {
    updateGym(id: $id, input: $input) { gyms { ${GYM} } }
  }`;
  const DELETE = `mutation ($id: ID!) { deleteGym(id: $id) { gyms { id } } }`;
  const list = async (userId: string) => (await run(userId, `{ me { gyms { ${GYM} } } }`)).me.gyms;
  const gym = (latitude: number, longitude: number, extra: object = {}) => ({
    latitude,
    longitude,
    addedAt: "2026-12-01T10:00:00.000Z",
    ...extra,
  });

  it("are added to one or several accounts, skipping those that have it", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    const brock = await addAccount(ann, { name: "Brock" });
    await run(ann, ADD, {
      ids: [ash.id],
      input: gym(43.12345678, -79.5, { name: " CN Tower ", addedAt: "2026-11-30T10:00:00Z" }),
    });
    // The group's +: Ash already has it, so only Misty and Brock get it.
    await run(ann, ADD, { ids: [ash.id, misty.id, brock.id], input: gym(43.123457, -79.5) });
    await run(ann, ADD, { ids: [misty.id], input: gym(1, 2) });

    const gyms = await list(ann);
    expect(gyms.map((g: Data) => [g.accountId, g.latitude, g.longitude, g.name])).toEqual([
      [ash.id, 43.123457, -79.5, "CN Tower"],
      [misty.id, 43.123457, -79.5, ""],
      [brock.id, 43.123457, -79.5, ""],
      [misty.id, 1, 2, ""],
    ]);
    expect(gyms[0].addedAt).toBe("2026-11-30T10:00:00.000Z");

    // Every account already has it: refused.
    expect(
      await errorCode(ann, ADD, { ids: [ash.id, misty.id], input: gym(43.123457, -79.5) }),
    ).toBe("BAD_USER_INPUT");
  });

  it("refuse bad input, a time in the future and more than 20 per account", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const future = new Date(Date.now() + 60 * 60_000).toISOString();
    for (const input of [
      gym(91, 0),
      gym(0, 181),
      gym(0, 0, { addedAt: future }),
      gym(0, 0, { addedAt: "soon" }),
      gym(0, 0, { name: "x".repeat(51) }),
    ])
      expect(await errorCode(ann, ADD, { ids: [ash.id], input })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, ADD, { ids: [], input: gym(0, 0) })).toBe("BAD_USER_INPUT");

    for (let i = 0; i < 20; i++) await run(ann, ADD, { ids: [ash.id], input: gym(i, 0) });
    expect(await errorCode(ann, ADD, { ids: [ash.id], input: gym(50, 0) })).toBe("BAD_USER_INPUT");
    expect(await GymModel.countDocuments()).toBe(20);
  });

  it("are edited and deleted, without two at one place", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, ADD, { ids: [ash.id], input: gym(1, 1) });
    await run(ann, ADD, { ids: [ash.id], input: gym(2, 2) });
    const [one, two] = await list(ann);

    const data = await run(ann, UPDATE, {
      id: one.id,
      input: gym(3, 3, { name: "Fountain", addedAt: "2026-12-02T08:30:00Z" }),
    });
    expect(data.updateGym.gyms).toMatchObject([
      { id: two.id },
      {
        id: one.id,
        latitude: 3,
        longitude: 3,
        name: "Fountain",
        addedAt: "2026-12-02T08:30:00.000Z",
      },
    ]);
    expect(await errorCode(ann, UPDATE, { id: one.id, input: gym(2, 2) })).toBe("BAD_USER_INPUT");

    await run(ann, DELETE, { id: one.id });
    expect((await list(ann)).map((g: Data) => g.id)).toEqual([two.id]);
  });

  it("are deleted with their account, and private to their owner", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    await run(ann, ADD, { ids: [ash.id, misty.id], input: gym(1, 1) });
    const [entry] = await list(ann);

    for (const [source, vars] of [
      [ADD, { ids: [ash.id], input: gym(5, 5) }],
      [UPDATE, { id: entry.id, input: gym(5, 5) }],
      [DELETE, { id: entry.id }],
    ] as [string, object][])
      expect(await errorCode(bob, source, vars)).toBe("NOT_FOUND");
    expect(await list(bob)).toEqual([]);

    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id });
    expect((await list(ann)).map((g: Data) => g.accountId)).toEqual([misty.id]);
  });
});

describe("wishlist", () => {
  const COLUMNS = `{ me { wishlistColumns { id count pokemon { pokemonId shiny } } } }`;
  const columnsOf = async (userId: string) => (await run(userId, COLUMNS)).me.wishlistColumns;
  const ADD = `mutation ($p: OwnedPokemonInput!, $n: Int) {
    addWishlistColumn(pokemon: $p, count: $n) { wishlistColumns { id count pokemon { pokemonId shiny } } }
  }`;
  const SET = `mutation ($a: ID!, $c: ID!, $i: Int!, $s: WishState!) {
    setWishlistSlot(accountId: $a, columnId: $c, index: $i, state: $s) { wishlist { columnId slots } }
  }`;
  const COUNT = `mutation ($id: ID!, $n: Int!) { updateWishlistColumn(id: $id, count: $n) { id } }`;
  const REORDER = `mutation ($ids: [ID!]!, $page: ID) {
    reorderWishlistColumns(ids: $ids, pageId: $page) {
      wishlistColumns { id pokemon { pokemonId } }
      wishlistPages { id order }
    }
  }`;
  const DELETE = `mutation ($id: ID!) { deleteWishlistColumn(id: $id) { wishlistColumns { id } } }`;
  const DEFAULTS = ["ZACIAN", "ZAMAZENTA", "NECROZMA", "KYUREM", "RAYQUAZA", "KYOGRE", "GROUDON"];

  it("starts with the default columns once, even after deleting them all", async () => {
    const [first, again] = await Promise.all([columnsOf(ann), columnsOf(ann)]);
    expect(first.map((c: Data) => c.pokemon.pokemonId)).toEqual(DEFAULTS);
    expect(again).toHaveLength(7);
    expect(await WishlistColumnModel.countDocuments({ ownerId: ann })).toBe(7);
    for (const c of first) await run(ann, DELETE, { id: c.id });
    expect(await columnsOf(ann)).toEqual([]);
    // Bob's are his own.
    expect(await columnsOf(bob)).toHaveLength(7);
  });

  it("adds, counts, moves and rejects duplicates and bad tags", async () => {
    for (const c of await columnsOf(ann)) await run(ann, DELETE, { id: c.id });
    await run(ann, ADD, { p: { pokemonId: "MEWTWO" }, n: 3 });
    const data = await run(ann, ADD, { p: { pokemonId: "MEWTWO", shiny: true } });
    expect(data.addWishlistColumn.wishlistColumns).toMatchObject([
      { count: 3, pokemon: { pokemonId: "MEWTWO", shiny: false } },
      { count: 1, pokemon: { pokemonId: "MEWTWO", shiny: true } },
    ]);
    expect(await errorCode(ann, ADD, { p: { pokemonId: "MEWTWO" } })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, ADD, { p: { pokemonId: "EEVEE", mega: true } })).toBe(
      "BAD_USER_INPUT",
    );
    // XXS and XXL are Outbox-only tags.
    expect(await errorCode(ann, ADD, { p: { pokemonId: "EEVEE", xxl: true } })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(ann, ADD, { p: { pokemonId: "EEVEE" }, n: 11 })).toBe("BAD_USER_INPUT");
    // Details aren't kept on a column.
    await run(ann, ADD, { p: { pokemonId: "EEVEE", level: 30 } });
    expect(
      (await WishlistColumnModel.findOne({ "pokemon.pokemonId": "EEVEE" }))!.pokemon.level,
    ).toBe(null);

    const [mewtwo, shinyMewtwo, eevee] = await columnsOf(ann);
    const moved = await run(ann, REORDER, { ids: [eevee.id, mewtwo.id, shinyMewtwo.id] });
    expect(
      moved.reorderWishlistColumns.wishlistColumns.map((c: Data) => c.pokemon.pokemonId),
    ).toEqual(["EEVEE", "MEWTWO", "MEWTWO"]);
    // Columns left out keep their order after the listed ones.
    await run(ann, REORDER, { ids: [mewtwo.id] });
    expect((await columnsOf(ann)).map((c: Data) => c.id)).toEqual([
      mewtwo.id,
      eevee.id,
      shinyMewtwo.id,
    ]);
    expect(await errorCode(ann, REORDER, { ids: [mewtwo.id, mewtwo.id] })).toBe("BAD_USER_INPUT");
    const bobs = (await columnsOf(bob))[0];
    expect(await errorCode(ann, REORDER, { ids: [bobs.id] })).toBe("NOT_FOUND");
    expect(await errorCode(ann, COUNT, { id: mewtwo.id, n: 0 })).toBe("BAD_USER_INPUT");
  });

  it("saves boxes, trims them with the count and cleans up after deletes", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    const [zacian, zamazenta] = await columnsOf(ann);
    await run(ann, COUNT, { id: zacian.id, n: 3 });

    await run(ann, SET, { a: ash.id, c: zacian.id, i: 1, s: "HAS" });
    const data = await run(ann, SET, { a: ash.id, c: zacian.id, i: 2, s: "REPLACE" });
    expect(data.setWishlistSlot.wishlist).toEqual([
      { columnId: zacian.id, slots: ["NEED", "HAS", "REPLACE"] },
    ]);
    // Out of range, or someone else's: refused.
    expect(await errorCode(ann, SET, { a: ash.id, c: zacian.id, i: 3, s: "HAS" })).toBe(
      "BAD_USER_INPUT",
    );
    expect(await errorCode(bob, SET, { a: ash.id, c: zacian.id, i: 0, s: "HAS" })).toBe(
      "NOT_FOUND",
    );
    const bobs = (await columnsOf(bob))[0];
    expect(await errorCode(ann, SET, { a: ash.id, c: bobs.id, i: 0, s: "HAS" })).toBe("NOT_FOUND");
    expect(await errorCode(bob, COUNT, { id: zacian.id, n: 2 })).toBe("NOT_FOUND");

    // Fewer boxes drop the ones past the count (and the mark, once it's all Needs).
    await run(ann, COUNT, { id: zacian.id, n: 2 });
    expect((await WishlistMarkModel.findOne({ accountId: ash.id }))!.slots).toEqual([
      "NEED",
      "HAS",
    ]);
    await run(ann, COUNT, { id: zacian.id, n: 1 });
    expect(await WishlistMarkModel.countDocuments()).toBe(0);

    // Back to all Needs saves nothing.
    await run(ann, SET, { a: misty.id, c: zamazenta.id, i: 0, s: "SKIP" });
    await run(ann, SET, { a: misty.id, c: zamazenta.id, i: 0, s: "NEED" });
    expect(await WishlistMarkModel.countDocuments()).toBe(0);

    // Deleting a column or an account deletes its boxes.
    await run(ann, SET, { a: ash.id, c: zacian.id, i: 0, s: "HAS" });
    await run(ann, SET, { a: misty.id, c: zamazenta.id, i: 0, s: "HAS" });
    await run(ann, DELETE, { id: zacian.id });
    expect(await WishlistMarkModel.countDocuments()).toBe(1);
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: misty.id });
    expect(await WishlistMarkModel.countDocuments()).toBe(0);
  });

  const TAGS = `{ me { wishlistTags { id name color } } }`;
  const NEW_TAG = `mutation ($name: String!, $color: String!) {
    createWishlistTag(name: $name, color: $color) { wishlistTags { id name color } }
  }`;
  const EDIT = `mutation ($id: ID!, $n: Int, $p: OwnedPokemonInput, $label: String, $note: String, $tags: [ID!]) {
    updateWishlistColumn(id: $id, count: $n, pokemon: $p, label: $label, note: $note, tagIds: $tags) {
      wishlistColumns { id label note tagIds pokemon { pokemonId shiny } }
    }
  }`;
  const PAGES = `{ me { wishlistPages { id name order filter { kind value } } } }`;
  const NEW_PAGE = `mutation ($name: String!, $filter: [WishlistFilterChipInput!]!) {
    createWishlistPage(name: $name, filter: $filter) { page { id name } me { wishlistPages { id } } }
  }`;
  const EDIT_PAGE = `mutation ($id: ID!, $name: String, $filter: [WishlistFilterChipInput!]) {
    updateWishlistPage(id: $id, name: $name, filter: $filter) { id name filter { kind value } }
  }`;

  it("edits a column's Pokémon, name, note and column tags, keeping its boxes", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const [zacian, zamazenta] = await columnsOf(ann);
    await run(ann, SET, { a: ash.id, c: zacian.id, i: 0, s: "HAS" });
    const tags = (await run(ann, NEW_TAG, { name: "Legendary", color: "#AA0000" }))
      .createWishlistTag.wishlistTags;
    expect(tags).toMatchObject([{ name: "Legendary", color: "#aa0000" }]);
    expect(await errorCode(ann, NEW_TAG, { name: "legendary", color: "#000000" })).toBe(
      "BAD_USER_INPUT",
    );

    const data = await run(ann, EDIT, {
      id: zacian.id,
      p: { pokemonId: "MEWTWO", shiny: true },
      label: "  Trade   Mewtwo ",
      note: "For Misty",
      tags: [tags[0].id],
    });
    expect(data.updateWishlistColumn.wishlistColumns[0]).toEqual({
      id: zacian.id,
      label: "Trade Mewtwo",
      note: "For Misty",
      tagIds: [tags[0].id],
      pokemon: { pokemonId: "MEWTWO", shiny: true },
    });
    // The boxes stay with the column.
    expect((await WishlistMarkModel.findOne({ accountId: ash.id }))!.slots).toEqual(["HAS"]);
    // Empty text clears; leaving a field out keeps it.
    const cleared = await run(ann, EDIT, { id: zacian.id, label: "" });
    expect(cleared.updateWishlistColumn.wishlistColumns[0]).toMatchObject({
      label: null,
      note: "For Misty",
    });
    // Another column's Pokémon, someone else's tag or column: refused.
    expect(
      await errorCode(ann, EDIT, { id: zamazenta.id, p: { pokemonId: "MEWTWO", shiny: true } }),
    ).toBe("BAD_USER_INPUT");
    const bobTag = (await run(bob, NEW_TAG, { name: "Mine", color: "#000000" })).createWishlistTag
      .wishlistTags[0];
    expect(await errorCode(ann, EDIT, { id: zacian.id, tags: [bobTag.id] })).toBe("NOT_FOUND");
    expect(await errorCode(bob, EDIT, { id: zacian.id, label: "x" })).toBe("NOT_FOUND");
    expect(await errorCode(ann, EDIT, { id: zacian.id, label: "x".repeat(41) })).toBe(
      "BAD_USER_INPUT",
    );

    // Deleting a tag takes it off columns and out of page filters.
    const page = (
      await run(ann, NEW_PAGE, { name: "Legends", filter: [{ kind: "TAG", value: tags[0].id }] })
    ).createWishlistPage.page;
    await run(ann, `mutation ($id: ID!) { deleteWishlistTag(id: $id) { id } }`, { id: tags[0].id });
    expect((await columnsOf(ann))[0]).not.toHaveProperty("tagIds.0");
    expect((await WishlistColumnModel.findById(zacian.id))!.tagIds).toEqual([]);
    const pages = (await run(ann, PAGES)).me.wishlistPages;
    expect(pages).toEqual([{ id: page.id, name: "Legends", order: [], filter: [] }]);
    expect((await run(ann, TAGS)).me.wishlistTags).toEqual([]);
  });

  it("keeps pages with their own filter and column order", async () => {
    const [zacian, zamazenta, necrozma] = await columnsOf(ann);
    const tag = (await run(ann, NEW_TAG, { name: "Swords", color: "#123456" })).createWishlistTag
      .wishlistTags[0];
    const filter = [
      { kind: "TAG", value: tag.id },
      { kind: "FLAG", value: "legendary" },
      { kind: "COLUMN", value: necrozma.id },
      { kind: "TEXT", value: "zac, zam" },
    ];
    const made = await run(ann, NEW_PAGE, { name: " Box  Legends ", filter });
    const page = made.createWishlistPage.page;
    expect(page.name).toBe("Box Legends");
    expect(made.createWishlistPage.me.wishlistPages).toEqual([{ id: page.id }]);
    expect((await run(ann, PAGES)).me.wishlistPages[0].filter).toEqual(filter);

    // Names are unique per owner; parts must be the owner's and make sense.
    expect(await errorCode(ann, NEW_PAGE, { name: "box legends", filter: [] })).toBe(
      "BAD_USER_INPUT",
    );
    expect(
      await errorCode(ann, NEW_PAGE, { name: "Other", filter: [{ kind: "FLAG", value: "mega" }] }),
    ).toBe("BAD_USER_INPUT");
    const bobColumn = (await columnsOf(bob))[0];
    expect(
      await errorCode(ann, NEW_PAGE, {
        name: "Other",
        filter: [{ kind: "COLUMN", value: bobColumn.id }],
      }),
    ).toBe("NOT_FOUND");
    expect(await errorCode(bob, EDIT_PAGE, { id: page.id, name: "Mine" })).toBe("NOT_FOUND");

    // Its own order: the listed columns first, then the ones it placed before.
    await run(ann, REORDER, { ids: [necrozma.id, zacian.id], page: page.id });
    const reordered = await run(ann, REORDER, { ids: [zamazenta.id], page: page.id });
    expect(reordered.reorderWishlistColumns.wishlistPages[0].order).toEqual([
      zamazenta.id,
      necrozma.id,
      zacian.id,
    ]);
    // The main order didn't change.
    expect((await columnsOf(ann)).slice(0, 3).map((c: Data) => c.id)).toEqual([
      zacian.id,
      zamazenta.id,
      necrozma.id,
    ]);

    // Renaming and refiltering; deleting a column takes it out of the order and the filter.
    const edited = await run(ann, EDIT_PAGE, { id: page.id, name: "Swords" });
    expect(edited.updateWishlistPage).toMatchObject({ name: "Swords", filter });
    await run(ann, DELETE, { id: necrozma.id });
    const after = (await run(ann, PAGES)).me.wishlistPages[0];
    expect(after.order).toEqual([zamazenta.id, zacian.id]);
    expect(after.filter.map((f: Data) => f.kind)).toEqual(["TAG", "FLAG", "TEXT"]);

    await run(ann, `mutation ($id: ID!) { deleteWishlistPage(id: $id) { id } }`, { id: page.id });
    expect((await run(ann, PAGES)).me.wishlistPages).toEqual([]);
    expect(await columnsOf(ann)).toHaveLength(6);
  });
});

describe("unown", () => {
  const SET = `mutation ($a: ID!, $l: String!, $v: UnownVariant!, $has: Boolean!) {
    setUnown(accountId: $a, letter: $l, variant: $v, has: $has) { unown { id normal shiny lucky xxl xxs } }
  }`;
  const unownOf = async (userId: string) =>
    (await run(userId, `{ me { accounts { name unown { normal shiny xxs } } } }`)).me.accounts;

  it("keeps each kind apart, in letter order, and starts empty", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    expect(await unownOf(ann)).toEqual([
      { name: "Ash", unown: { normal: [], shiny: [], xxs: [] } },
      { name: "Misty", unown: { normal: [], shiny: [], xxs: [] } },
    ]);

    for (const l of ["?", "B", "A", "!"])
      await run(ann, SET, { a: ash.id, l, v: "NORMAL", has: true });
    // Two first marks at once both land.
    await Promise.all([
      run(ann, SET, { a: misty.id, l: "Z", v: "SHINY", has: true }),
      run(ann, SET, { a: misty.id, l: "Q", v: "XXS", has: true }),
    ]);
    // Marking twice is fine; un-marking takes it off that kind only.
    await run(ann, SET, { a: ash.id, l: "B", v: "NORMAL", has: true });
    await run(ann, SET, { a: ash.id, l: "B", v: "SHINY", has: true });
    const data = await run(ann, SET, { a: ash.id, l: "A", v: "NORMAL", has: false });
    expect(data.setUnown.unown).toEqual({
      id: ash.id,
      normal: ["B", "!", "?"],
      shiny: ["B"],
      lucky: [],
      xxl: [],
      xxs: [],
    });
    expect((await unownOf(ann))[1].unown).toEqual({ normal: [], shiny: ["Z"], xxs: ["Q"] });
    // Un-marking on an account with no marks yet creates nothing.
    const brock = await addAccount(ann, { name: "Brock" });
    await run(ann, SET, { a: brock.id, l: "A", v: "LUCKY", has: false });
    expect(await UnownModel.countDocuments()).toBe(2);
  });

  it("refuses other letters, is private, and goes with its account", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    for (const l of ["a", "AA", "", "1"])
      expect(await errorCode(ann, SET, { a: ash.id, l, v: "NORMAL", has: true })).toBe(
        "BAD_USER_INPUT",
      );
    expect(await errorCode(bob, SET, { a: ash.id, l: "A", v: "NORMAL", has: true })).toBe(
      "NOT_FOUND",
    );
    await run(ann, SET, { a: ash.id, l: "A", v: "XXL", has: true });
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id });
    expect(await UnownModel.countDocuments()).toBe(0);
  });
});

describe("medals", () => {
  const PROGRESS = `mutation ($a: ID!, $k: ID!, $p: Int!) {
    setMedalProgress(accountId: $a, medalKey: $k, progress: $p) { medalProgress { medalKey progress } }
  }`;
  const SAVE = `mutation ($key: ID, $input: MedalInput!) {
    saveMedal(key: $key, input: $input) { medals { id name description category targets builtIn defaultTargets } }
  }`;
  const DELETE = `mutation ($key: ID!) { deleteMedal(key: $key) { medals { id } } }`;
  const medals = async (userId: string) =>
    (await run(userId, `{ me { medals { id name category targets builtIn defaultTargets } } }`)).me
      .medals;

  it("lists the built-in medals and keeps each account's progress", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const list = await medals(ann);
    expect(list[0]).toEqual({
      id: "JOGGER",
      name: "Jogger",
      category: "ACTIVITY",
      targets: [10, 100, 1000, 10000],
      builtIn: true,
      defaultTargets: null,
    });

    await run(ann, PROGRESS, { a: ash.id, k: "JOGGER", p: 1234 });
    await Promise.all([
      run(ann, PROGRESS, { a: ash.id, k: "TYPE_FIRE", p: 5 }),
      run(ann, PROGRESS, { a: ash.id, k: "TYPE_FIRE", p: 7 }),
    ]);
    let data = await run(ann, PROGRESS, { a: ash.id, k: "JOGGER", p: 2000 });
    expect(data.setMedalProgress.medalProgress).toHaveLength(2);
    expect(data.setMedalProgress.medalProgress).toContainEqual({
      medalKey: "JOGGER",
      progress: 2000,
    });
    // 0 clears it.
    data = await run(ann, PROGRESS, { a: ash.id, k: "JOGGER", p: 0 });
    expect(data.setMedalProgress.medalProgress.map((p: Data) => p.medalKey)).toEqual(["TYPE_FIRE"]);

    for (const vars of [
      { k: "JOGGER", p: -1 },
      { k: "JOGGER", p: 1_000_000_001 },
    ])
      expect(await errorCode(ann, PROGRESS, { a: ash.id, ...vars })).toBe("BAD_USER_INPUT");
    expect(await errorCode(ann, PROGRESS, { a: ash.id, k: "NO_SUCH_MEDAL", p: 1 })).toBe(
      "NOT_FOUND",
    );
  });

  it("keeps Legacy 50 as a level from 41 to 50, last, with no targets to change", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const list = await medals(ann);
    expect(list.at(-1)).toMatchObject({ id: "LEGACY_50", name: "Legacy 50", category: "LEGACY" });

    let data = await run(ann, PROGRESS, { a: ash.id, k: "LEGACY_50", p: 44 });
    expect(data.setMedalProgress.medalProgress).toEqual([{ medalKey: "LEGACY_50", progress: 44 }]);
    // Other numbers, or a tier without a level, are refused.
    for (const p of [40, 51, 1000])
      expect(await errorCode(ann, PROGRESS, { a: ash.id, k: "LEGACY_50", p })).toBe(
        "BAD_USER_INPUT",
      );
    const TIER = `mutation ($a: ID!) {
      setMedalProgress(accountId: $a, medalKey: "LEGACY_50", tier: PLATINUM) { id }
    }`;
    expect(await errorCode(ann, TIER, { a: ash.id })).toBe("BAD_USER_INPUT");
    // Don't Have clears it.
    data = await run(ann, PROGRESS, { a: ash.id, k: "LEGACY_50", p: 0 });
    expect(data.setMedalProgress.medalProgress).toEqual([]);

    expect(
      await errorCode(ann, SAVE, {
        key: "LEGACY_50",
        input: { name: "", description: "", targets: [1, 2, 3, 4] },
      }),
    ).toBe("BAD_USER_INPUT");
  });

  it("remembers when each medal and the account's medals were last saved", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const id = new mongoose.Types.ObjectId(ash.id);
    const SET = `mutation ($a: ID!, $k: ID!, $p: Int) {
      setMedalProgress(accountId: $a, medalKey: $k, progress: $p) {
        medalsUpdatedAt medalProgress { medalKey updatedAt }
      }
    }`;
    const save = async (p: number) =>
      (await run(ann, SET, { a: ash.id, k: "JOGGER", p })).setMedalProgress;
    const LONG_AGO = new Date("2026-01-01T00:00:00Z");
    const backdate = async () => {
      await GoAccountModel.collection.updateOne(
        { _id: id },
        { $set: { medalsUpdatedAt: LONG_AGO } },
      );
      await MedalProgressModel.collection.updateMany(
        { accountId: id },
        { $set: { updatedAt: LONG_AGO } },
      );
    };

    const fresh = await run(ann, `{ me { accounts { medalsUpdatedAt } } }`);
    expect(fresh.me.accounts).toEqual([{ medalsUpdatedAt: null }]);

    let before = Date.now();
    let saved = await save(100);
    expect(Date.parse(saved.medalsUpdatedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(saved.medalProgress[0].updatedAt)).toBeGreaterThanOrEqual(before);

    // Saving the same count again still counts ("still right").
    await backdate();
    before = Date.now();
    saved = await save(100);
    expect(Date.parse(saved.medalsUpdatedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(saved.medalProgress[0].updatedAt)).toBeGreaterThanOrEqual(before);

    // So does clearing it: the account remembers, though the medal's entry is gone.
    await backdate();
    before = Date.now();
    saved = await save(0);
    expect(saved.medalProgress).toEqual([]);
    expect(Date.parse(saved.medalsUpdatedAt)).toBeGreaterThanOrEqual(before);
    const { me } = await run(ann, `{ me { accounts { medalsUpdatedAt } } }`);
    expect(me.accounts[0].medalsUpdatedAt).toBe(saved.medalsUpdatedAt);
  });

  it("keeps a tier picked without a count, until a count replaces it", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const SET = `mutation ($a: ID!, $k: ID!, $p: Int, $t: MedalTier) {
      setMedalProgress(accountId: $a, medalKey: $k, progress: $p, tier: $t) {
        medalProgress { medalKey progress tier }
      }
    }`;
    const entry = async (vars: Data) =>
      (await run(ann, SET, { a: ash.id, k: "JOGGER", ...vars })).setMedalProgress.medalProgress;

    expect(await entry({ t: "GOLD" })).toEqual([
      { medalKey: "JOGGER", progress: null, tier: "GOLD" },
    ]);
    // A count replaces the tier (its tier follows from the targets on the client)...
    expect(await entry({ p: 150, t: "GOLD" })).toEqual([
      { medalKey: "JOGGER", progress: 150, tier: null },
    ]);
    // ...and a tier alone replaces the count.
    expect(await entry({ t: "SILVER" })).toEqual([
      { medalKey: "JOGGER", progress: null, tier: "SILVER" },
    ]);
    // Neither (or a count of 0 with no tier) clears it.
    expect(await entry({})).toEqual([]);
    await entry({ t: "BRONZE" });
    expect(await entry({ p: 0 })).toEqual([]);
  });

  describe("checking one off for many accounts", () => {
    const CHECK_OFF = `mutation ($ids: [ID!]!, $k: ID!, $t: MedalTier, $l: Int) {
      checkOffMedal(accountIds: $ids, medalKey: $k, tier: $t, level: $l) {
        accounts { id medalsUpdatedAt medalProgress { medalKey progress tier updatedAt } }
        previous { accountId progress tier updatedAt medalsUpdatedAt }
      }
    }`;
    const RESTORE = `mutation ($k: ID!, $previous: [PreviousMedalInput!]!) {
      restoreMedalProgress(medalKey: $k, previous: $previous) { id }
    }`;
    const SET = `mutation ($a: ID!, $k: ID!, $p: Int, $t: MedalTier) {
      setMedalProgress(accountId: $a, medalKey: $k, progress: $p, tier: $t) { id }
    }`;
    const LONG_AGO = "2026-01-01T00:00:00.000Z";
    const checkOff = async (vars: Data) => (await run(ann, CHECK_OFF, vars)).checkOffMedal;
    /** Every account's medals and dates, by name. */
    const state = async () => {
      const { me } = await run(
        ann,
        `{ me { accounts { name medalsUpdatedAt medalProgress { medalKey progress tier updatedAt } } } }`,
      );
      return Object.fromEntries(me.accounts.map(({ name, ...rest }: Data) => [name, rest]));
    };
    /** Accounts with these Jogger entries (10, 100, 1,000, 10,000), last saved long ago. */
    const withJogger = async (entries: Record<string, Data>) => {
      const ids: Record<string, string> = {};
      for (const [name, entry] of Object.entries(entries)) {
        ids[name] = (await addAccount(ann, { name })).id;
        if (entry) await run(ann, SET, { a: ids[name], k: "JOGGER", ...entry });
      }
      const $set = { updatedAt: new Date(LONG_AGO) };
      await MedalProgressModel.collection.updateMany({}, { $set });
      await GoAccountModel.collection.updateMany(
        { medalsUpdatedAt: { $ne: null } },
        { $set: { medalsUpdatedAt: new Date(LONG_AGO) } },
      );
      return ids;
    };

    it("raises the ones below the tier and never lowers one", async () => {
      const ids = await withJogger({
        None: null,
        Silver: { t: "SILVER" },
        Count: { p: 420 },
        Gold: { t: "GOLD" },
        GoldCount: { p: 1000 },
        Platinum: { p: 52_000 },
      });
      const was = await state();
      const before = Date.now();
      const { accounts, previous } = await checkOff({
        ids: Object.values(ids),
        k: "JOGGER",
        t: "GOLD",
      });
      expect(accounts.map((a: Data) => a.id)).toEqual([ids.None, ids.Silver, ids.Count]);
      for (const a of accounts) {
        expect(a.medalProgress).toMatchObject([
          { medalKey: "JOGGER", progress: null, tier: "GOLD" },
        ]);
        expect(Date.parse(a.medalsUpdatedAt)).toBeGreaterThanOrEqual(before);
        expect(Date.parse(a.medalProgress[0].updatedAt)).toBeGreaterThanOrEqual(before);
      }
      const none = { progress: null, tier: null, updatedAt: null, medalsUpdatedAt: null };
      const old = { updatedAt: LONG_AGO, medalsUpdatedAt: LONG_AGO };
      expect(previous).toEqual([
        { accountId: ids.None, ...none },
        { accountId: ids.Silver, progress: null, tier: "SILVER", ...old },
        { accountId: ids.Count, progress: 420, tier: null, ...old },
      ]);
      // The ones already there keep their counts and dates.
      const now = await state();
      for (const name of ["Gold", "GoldCount", "Platinum"]) expect(now[name]).toEqual(was[name]);

      // Undo puts everything back as it was, dates too.
      await run(ann, RESTORE, { k: "JOGGER", previous });
      expect(await state()).toEqual(was);
    });

    it("goes by the owner's own targets", async () => {
      const ids = await withJogger({ Ash: { p: 1234 } });
      await run(ann, SAVE, {
        key: "JOGGER",
        input: { name: "", description: "", targets: [10, 100, 500, 1000] },
      });
      const vars = { ids: [ids.Ash], k: "JOGGER", t: "PLATINUM" };
      expect((await checkOff(vars)).accounts).toEqual([]);
    });

    it("takes a level for Legacy 50", async () => {
      const ids = await withJogger({ Ash: null, Misty: null, Brock: null });
      await run(ann, SET, { a: ids.Misty, k: "LEGACY_50", p: 44 });
      await run(ann, SET, { a: ids.Brock, k: "LEGACY_50", p: 50 });
      const vars = { ids: Object.values(ids), k: "LEGACY_50" };
      const { accounts, previous } = await checkOff({ ...vars, l: 47 });
      expect(accounts.map((a: Data) => a.id)).toEqual([ids.Ash, ids.Misty]);
      expect(accounts[0].medalProgress).toMatchObject([{ progress: 47, tier: null }]);
      await run(ann, RESTORE, { k: "LEGACY_50", previous });
      expect((await state()).Misty.medalProgress).toMatchObject([{ progress: 44 }]);
      expect((await state()).Ash.medalProgress).toEqual([]);

      for (const bad of [{ l: 40 }, { l: 51 }, { t: "PLATINUM" }, {}]) {
        expect(await errorCode(ann, CHECK_OFF, { ...vars, ...bad })).toBe("BAD_USER_INPUT");
      }
      const level = [{ accountId: ids.Ash, progress: 12 }];
      expect(await errorCode(ann, RESTORE, { k: "LEGACY_50", previous: level })).toBe(
        "BAD_USER_INPUT",
      );
    });

    it("changes nothing unless every account is the caller's", async () => {
      const { Ash } = await withJogger({ Ash: null });
      const gary = await addAccount(bob, { name: "Gary" });
      const vars = (ids: string[]) => ({ ids, k: "JOGGER", t: "GOLD" });
      expect(await errorCode(ann, CHECK_OFF, vars([Ash!, gary.id]))).toBe("NOT_FOUND");
      expect(await errorCode(null, CHECK_OFF, vars([Ash!]))).toBe("UNAUTHENTICATED");
      expect(await errorCode(ann, CHECK_OFF, vars([]))).toBe("BAD_USER_INPUT");
      expect(await errorCode(ann, CHECK_OFF, vars(Array(1001).fill(Ash)))).toBe("BAD_USER_INPUT");
      expect(await errorCode(ann, CHECK_OFF, { ...vars([Ash!]), t: null })).toBe("BAD_USER_INPUT");
      expect(await errorCode(ann, CHECK_OFF, { ...vars([Ash!]), l: 45 })).toBe("BAD_USER_INPUT");
      expect(await errorCode(ann, CHECK_OFF, { ...vars([Ash!]), k: "NOPE" })).toBe("NOT_FOUND");
      const previous = [Ash, gary.id].map((accountId) => ({ accountId, tier: "GOLD" }));
      expect(await errorCode(ann, RESTORE, { k: "JOGGER", previous })).toBe("NOT_FOUND");
      expect(await MedalProgressModel.countDocuments()).toBe(0);
    });
  });

  it("changes a built-in medal's targets and puts them back", async () => {
    let data = await run(ann, SAVE, {
      key: "ALOLA",
      input: { name: "Ignored", targets: [5, 20, 50, 88] },
    });
    expect(data.saveMedal.medals.find((m: Data) => m.id === "ALOLA")).toMatchObject({
      name: "Alola",
      targets: [5, 20, 50, 88],
      defaultTargets: [5, 25, 50, 86],
    });
    // Only Ann's.
    expect((await medals(bob)).find((m: Data) => m.id === "ALOLA").targets).toEqual([
      5, 25, 50, 86,
    ]);
    expect(await errorCode(ann, SAVE, { key: "ALOLA", input: { targets: [5, 20, 20, 88] } })).toBe(
      "BAD_USER_INPUT",
    );

    // Saving the built-in targets again, or deleting, puts them back.
    await run(ann, SAVE, { key: "ALOLA", input: { targets: [5, 25, 50, 86] } });
    expect(await MedalDefinitionModel.countDocuments()).toBe(0);
    await run(ann, SAVE, { key: "ALOLA", input: { targets: [5, 20, 50, 88] } });
    data = await run(ann, DELETE, { key: "ALOLA" });
    expect(await MedalDefinitionModel.countDocuments()).toBe(0);
    expect(data.deleteMedal.medals.some((m: Data) => m.id === "ALOLA")).toBe(true);
  });

  it("adds, changes and deletes medals of one's own, with their progress", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const data = await run(ann, SAVE, {
      input: { name: " Shiny Hunter ", description: "Shinies caught", targets: [1, 10, 100, 500] },
    });
    const mine = data.saveMedal.medals.at(-1);
    expect(mine).toMatchObject({
      name: "Shiny Hunter",
      description: "Shinies caught",
      category: "CUSTOM",
      builtIn: false,
      defaultTargets: null,
    });
    expect(mine.id).toMatch(/^MY_[0-9a-f]{24}$/);

    await run(ann, SAVE, {
      key: mine.id,
      input: { name: "Shiny Hunter", description: "", targets: [1, 20, 200, 1000] },
    });
    expect((await medals(ann)).at(-1).targets).toEqual([1, 20, 200, 1000]);
    await run(ann, PROGRESS, { a: ash.id, k: mine.id, p: 25 });

    // Bob can't see, use, change or delete it.
    expect((await medals(bob)).some((m: Data) => m.id === mine.id)).toBe(false);
    const brock = await addAccount(bob, { name: "Brock" });
    expect(await errorCode(bob, PROGRESS, { a: brock.id, k: mine.id, p: 1 })).toBe("NOT_FOUND");
    expect(
      await errorCode(bob, SAVE, { key: mine.id, input: { name: "X", targets: [1, 2, 3, 4] } }),
    ).toBe("NOT_FOUND");
    expect(await errorCode(bob, DELETE, { key: mine.id })).toBe("NOT_FOUND");
    expect(await errorCode(ann, SAVE, { input: { name: "", targets: [1, 2, 3, 4] } })).toBe(
      "BAD_USER_INPUT",
    );

    await run(ann, DELETE, { key: mine.id });
    expect(await MedalProgressModel.countDocuments()).toBe(0);
    expect((await medals(ann)).at(-1).builtIn).toBe(true);
  });

  it("goes with its account", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(ann, PROGRESS, { a: ash.id, k: "KANTO", p: 151 });
    expect(await errorCode(bob, PROGRESS, { a: ash.id, k: "KANTO", p: 1 })).toBe("NOT_FOUND");
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id });
    expect(await MedalProgressModel.countDocuments()).toBe(0);
  });
});

describe("privacy", () => {
  it("needs a signed-in user", async () => {
    expect(await errorCode(null, `{ me { id } }`)).toBe("UNAUTHENTICATED");
    expect(await errorCode(null, `mutation { createAccount(input: { name: "X" }) { id } }`)).toBe(
      "UNAUTHENTICATED",
    );
  });

  it("keeps each user's accounts and notes to themselves", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const note = await run(
      ann,
      `mutation ($id: ID!) { createNote(accountId: $id, tab: GENERAL, text: "secret") { account { notes { id } } } }`,
      { id: ash.id },
    );
    const noteId = note.createNote.account.notes[0].id;

    expect(await run(bob, `{ me { accounts { id } notes { id } } }`)).toEqual({
      me: { accounts: [], notes: [] },
    });
    // Everything of Ann's is NOT_FOUND to Bob, not FORBIDDEN, so ids don't leak.
    const asBob: [string, object][] = [
      [`query ($id: ID!) { account(id: $id) { id } }`, { id: ash.id }],
      [
        `mutation ($id: ID!) { updateAccount(id: $id, input: { raidPasses: 9 }) { id } }`,
        { id: ash.id },
      ],
      [`mutation ($id: ID!) { moveAccount(id: $id) { id } }`, { id: ash.id }],
      [`mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: ash.id }],
      [
        `mutation ($id: ID!) { createNote(accountId: $id, tab: GENERAL, text: "x") { me { id } } }`,
        { id: ash.id },
      ],
      [`mutation ($id: ID!) { updateNote(id: $id, done: true) { me { id } } }`, { id: noteId }],
      [`mutation ($id: ID!) { deleteNote(id: $id) { me { id } } }`, { id: noteId }],
      [`query ($id: ID!) { account(id: $id) { id } }`, { id: "not-an-id" }],
    ];
    for (const [source, vars] of asBob)
      expect(await errorCode(bob, source, vars)).toBe("NOT_FOUND");

    // Bob can't move his account next to one of Ann's either.
    const brock = await addAccount(bob, { name: "Brock" });
    expect(
      await errorCode(
        bob,
        `mutation ($id: ID!, $b: ID) { moveAccount(id: $id, beforeId: $b) { id } }`,
        {
          id: brock.id,
          b: ash.id,
        },
      ),
    ).toBe("BAD_USER_INPUT");

    // Nothing of Ann's changed.
    expect(await names(ann)).toEqual(["Ash"]);
    expect((await NoteModel.findById(noteId).lean())?.done).toBe(false);
    expect((await GoAccountModel.findById(ash.id).lean())?.raidPasses).toBe(0);
  });
});

describe("account export and import", () => {
  const PREVIEW = `query ($data: String!) { importPreview(data: $data) {
    accounts skipped newGroups newTags newWishlistColumns newMedals changedMedals warnings } }`;
  const IMPORT = `mutation ($data: String!) { importAccounts(data: $data) {
    me { id accounts { id name } }
    summary { accounts skipped newGroups newTags newWishlistColumns newMedals changedMedals warnings } } }`;
  const exportOf = async (userId: string) =>
    (await run(userId, `{ accountExport }`)).accountExport as string;

  /** Ann: Ash (main, in Raid Team) and Brock, lucky friends, with something on every tab. */
  async function annWithEverything() {
    const owner = new mongoose.Types.ObjectId(ann);
    const ash = await addAccount(ann, {
      name: "Ash",
      team: "MYSTIC",
      level: 40,
      raidPasses: 3,
      rareCandy: 250,
      rareCandyXl: 12,
    });
    const brock = await addAccount(ann, { name: "Brock" });
    const [ashId, brockId] = [ash.id, brock.id].map((id) => new mongoose.Types.ObjectId(id));
    const group = await AccountGroupModel.create({
      ownerId: owner,
      name: "Raid Team",
      nameKey: "raid team",
      tags: ["raids"],
      color: "PINK",
    });
    await GoAccountModel.updateOne(
      { _id: ashId },
      { groupId: group._id, main: true, favorite: true },
    );
    const pair = [ashId, brockId].sort((x, y) => x.toString().localeCompare(y.toString()));
    await LuckyPairModel.create({ ownerId: owner, accountIds: pair, pairKey: pair.join(":") });
    const trade = await tagId(ann, "Trade");
    const own = await NoteTagModel.create({
      ownerId: owner,
      name: "Mine",
      nameKey: "mine",
      color: "#123456",
    });
    const member = { pokemonId: "CHARIZARD", id: "member-1", shiny: true, xxl: true };
    await NoteModel.create([
      {
        ownerId: owner,
        accountId: ashId,
        tab: "GENERAL",
        text: "Walk the buddy",
        priority: "HIGH",
        tagIds: [new mongoose.Types.ObjectId(trade), own._id],
        dueAt: new Date("2030-08-08T19:00:00Z"),
        done: false,
        ownedPokemonId: null,
        createdAt: new Date("2025-01-02T03:04:05Z"),
      },
      {
        ownerId: owner,
        accountId: ashId,
        tab: "BATTLE",
        text: "Needs an Elite TM",
        priority: "NORMAL",
        done: false,
        ownedPokemonId: "member-1",
      },
    ]);
    await BattlePartyModel.create({
      ownerId: owner,
      accountId: ashId,
      type: "FIRE",
      members: [member],
      rating: "A",
    });
    await TradeFodderModel.create({
      ownerId: owner,
      accountId: ashId,
      pokemon: { pokemonId: "PIKACHU", lucky: true },
      key: "PIKACHU|lucky",
      quantity: 3,
      note: "For Misty",
    });
    await GymModel.create({
      ownerId: owner,
      accountId: brockId,
      latitude: 43.6532,
      longitude: -79.3832,
      key: "43.6532,-79.3832",
      name: "City Hall",
      addedAt: new Date("2026-01-01T12:00:00Z"),
    });
    await UnownModel.create({ ownerId: owner, accountId: ashId, normal: ["A", "B"], shiny: ["!"] });
    await MedalDefinitionModel.create([
      { ownerId: owner, key: "JOGGER", custom: false, targets: [5, 50, 500, 5000] },
      {
        ownerId: owner,
        key: "MY_abc",
        custom: true,
        name: "Raid Boss",
        description: "Raids won",
        targets: [1, 2, 3, 4],
      },
    ]);
    await MedalProgressModel.create([
      { ownerId: owner, accountId: ashId, medalKey: "JOGGER", progress: 120 },
      { ownerId: owner, accountId: ashId, medalKey: "MY_abc", progress: null, tier: "GOLD" },
      { ownerId: owner, accountId: ashId, medalKey: "LEGACY_50", progress: 47 },
    ]);
    // When they were last saved goes with them.
    await MedalProgressModel.collection.updateOne(
      { accountId: ashId, medalKey: "JOGGER" },
      { $set: { updatedAt: new Date("2026-03-04T05:06:07Z") } },
    );
    await GoAccountModel.updateOne(
      { _id: ashId },
      { medalsUpdatedAt: new Date("2026-03-04T05:06:07Z") },
    );
    const [swords] = await WishlistTagModel.create([
      { ownerId: owner, name: "Mascot", nameKey: "mascot", color: "#ffcc00" },
    ]);
    const column = await WishlistColumnModel.create({
      ownerId: owner,
      pokemon: { pokemonId: "PIKACHU", shiny: true },
      key: "PIKACHU|shiny",
      count: 2,
      position: "a0",
      label: "Sparky",
      note: "Trade from Brock",
      tagIds: [swords!._id],
    });
    await WishlistMarkModel.create({
      ownerId: owner,
      accountId: brockId,
      columnId: column._id,
      slots: ["HAS", "REPLACE"],
    });
  }

  it("moves every account and what's tracked for it to another login", async () => {
    await annWithEverything();
    const data = await exportOf(ann);
    const file = JSON.parse(data);
    expect(file).toMatchObject({ format: "celadon-accounts", version: 1 });
    expect(file.accounts.map((a: { name: string }) => a.name)).toEqual(["Ash", "Brock"]);

    // The preview says what will come, and saves nothing.
    const { importPreview } = await run(bob, PREVIEW, { data });
    expect(importPreview).toMatchObject({
      accounts: ["Ash", "Brock"],
      skipped: [],
      newGroups: ["Raid Team"],
      newTags: ["Mine"],
      newWishlistColumns: 1,
      newMedals: 1,
      changedMedals: 1,
      warnings: [],
    });
    expect(await GoAccountModel.countDocuments({ ownerId: bob })).toBe(0);

    const { importAccounts } = await run(bob, IMPORT, { data });
    expect(importAccounts.summary.accounts).toEqual(["Ash", "Brock"]);
    const accounts = await GoAccountModel.find({ ownerId: bob }).lean();
    const ash = accounts.find((a) => a.name === "Ash")!;
    const brock = accounts.find((a) => a.name === "Brock")!;
    expect(ash).toMatchObject({
      team: "MYSTIC",
      level: 40,
      raidPasses: 3,
      rareCandy: 250,
      rareCandyXl: 12,
      main: true,
      favorite: true,
    });
    expect(ash.raidPassesUpdatedAt).toBeInstanceOf(Date);
    expect(ash.rareCandyUpdatedAt).toBeInstanceOf(Date);
    expect(ash.rareCandyXlUpdatedAt).toBeInstanceOf(Date);
    const group = await AccountGroupModel.findOne({ ownerId: bob }).lean();
    expect(group).toMatchObject({ name: "Raid Team", tags: ["raids"], color: "PINK" });
    expect(ash.groupId?.equals(group!._id)).toBe(true);

    // Notes keep their tags (made by name), dates, and the Pokémon they're on (with its new id).
    const party = await BattlePartyModel.findOne({ ownerId: bob }).lean();
    expect(party).toMatchObject({ type: "FIRE", rating: "A" });
    expect(party!.members[0]).toMatchObject({ pokemonId: "CHARIZARD", shiny: true, xxl: true });
    expect(party!.members[0]!.id).not.toBe("member-1");
    const notes = await NoteModel.find({ ownerId: bob }).sort({ createdAt: 1 }).lean();
    expect(notes).toHaveLength(2);
    const general = notes.find((n) => n.tab === "GENERAL")!;
    expect(general.createdAt.toISOString()).toBe("2025-01-02T03:04:05.000Z");
    expect(general.dueAt?.toISOString()).toBe("2030-08-08T19:00:00.000Z");
    const bobTags = await NoteTagModel.find({ ownerId: bob }).lean();
    const names = new Map(bobTags.map((t) => [t._id.toString(), t.name]));
    expect(general.tagIds!.map((id) => names.get(id.toString())).sort()).toEqual(["Mine", "Trade"]);
    expect(notes.find((n) => n.tab === "BATTLE")!.ownedPokemonId).toBe(party!.members[0]!.id);

    // Every tab's data.
    expect(await TradeFodderModel.findOne({ ownerId: bob }).lean()).toMatchObject({
      quantity: 3,
      note: "For Misty",
      key: "PIKACHU|lucky",
      // Imported in the file's order, which is the account's own order.
      position: 0,
    });
    expect(await GymModel.findOne({ ownerId: bob }).lean()).toMatchObject({
      name: "City Hall",
      latitude: 43.6532,
    });
    expect(await UnownModel.findOne({ ownerId: bob }).lean()).toMatchObject({
      normal: ["A", "B"],
      shiny: ["!"],
    });
    const defs = await MedalDefinitionModel.find({ ownerId: bob }).lean();
    const raidBoss = defs.find((d) => d.custom)!;
    expect(raidBoss).toMatchObject({ name: "Raid Boss", targets: [1, 2, 3, 4] });
    expect(raidBoss.key).toMatch(/^MY_/);
    expect(raidBoss.key).not.toBe("MY_abc");
    expect(defs.find((d) => !d.custom)).toMatchObject({
      key: "JOGGER",
      targets: [5, 50, 500, 5000],
    });
    const progress = await MedalProgressModel.find({ ownerId: bob }).lean();
    expect(ash.medalsUpdatedAt).toEqual(new Date("2026-03-04T05:06:07Z"));
    expect(brock.medalsUpdatedAt ?? null).toBeNull();
    expect(progress.find((p) => p.medalKey === "JOGGER")?.updatedAt).toEqual(
      new Date("2026-03-04T05:06:07Z"),
    );
    expect(progress.map((p) => [p.medalKey, p.progress, p.tier]).sort()).toEqual(
      [
        ["JOGGER", 120, null],
        ["LEGACY_50", 47, null],
        [raidBoss.key, null, "GOLD"],
      ].sort(),
    );
    const mark = await WishlistMarkModel.findOne({ ownerId: bob }).lean();
    expect(mark).toMatchObject({ slots: ["HAS", "REPLACE"] });
    expect(mark!.accountId.equals(brock._id)).toBe(true);
    // The column keeps its own name, note and column tags.
    const bobColumnTags = await WishlistTagModel.find({ ownerId: bob }).lean();
    expect(bobColumnTags).toMatchObject([{ name: "Mascot", color: "#ffcc00" }]);
    const bobColumn = await WishlistColumnModel.findOne({
      ownerId: bob,
      key: "PIKACHU|shiny",
    }).lean();
    expect(bobColumn).toMatchObject({ label: "Sparky", note: "Trade from Brock" });
    expect(bobColumn!.tagIds!.map(String)).toEqual([bobColumnTags[0]!._id.toString()]);
    const pair = await LuckyPairModel.findOne({ ownerId: bob }).lean();
    expect(pair!.accountIds.map(String).sort()).toEqual([ash._id, brock._id].map(String).sort());

    // Ann's data is untouched.
    expect(await GoAccountModel.countDocuments({ ownerId: ann })).toBe(2);
  });

  it("skips names the owner already has, and then brings nothing else along", async () => {
    await annWithEverything();
    const data = await exportOf(ann);
    const before = await AccountGroupModel.countDocuments({ ownerId: ann });
    const { importAccounts } = await run(ann, IMPORT, { data });
    expect(importAccounts.summary).toMatchObject({
      accounts: [],
      skipped: ["Ash", "Brock"],
      newGroups: [],
      newTags: [],
    });
    expect(await GoAccountModel.countDocuments({ ownerId: ann })).toBe(2);
    expect(await AccountGroupModel.countDocuments({ ownerId: ann })).toBe(before);

    // Only the new one comes in; it keeps its lucky friend who was already there.
    const file = JSON.parse(data);
    file.accounts[0].name = "ash"; // still Ash, ignoring case
    file.accounts.push({ name: "Misty", luckyFriends: ["Brock"], main: true });
    const { importAccounts: second } = await run(ann, IMPORT, { data: JSON.stringify(file) });
    expect(second.summary.accounts).toEqual(["Misty"]);
    expect(second.summary.skipped).toEqual(["ash", "Brock"]);
    const misty = await GoAccountModel.findOne({ ownerId: ann, name: "Misty" }).lean();
    expect(misty!.main).toBe(false); // Ash is still the main
    expect(await LuckyPairModel.countDocuments({ ownerId: ann, accountIds: misty!._id })).toBe(1);
  });

  it("refuses a file that isn't a valid export, saying where", async () => {
    const bad = async (data: string) => {
      const result = await exec(bob, PREVIEW, { data });
      expect(result.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
      return result.errors![0]!.message;
    };
    expect(await bad("not json")).toBe("This file isn't valid JSON");
    expect(await bad(JSON.stringify({ accounts: [] }))).toBe("This isn't a Celadon account export");
    const file = { format: "celadon-accounts", version: 1, accounts: [{ name: "Ash", level: 99 }] };
    expect(await bad(JSON.stringify(file))).toBe("Account 1 (Ash), level: Level must be 1 to 80");
    expect(await GoAccountModel.countDocuments({ ownerId: bob })).toBe(0);
  });

  it("needs sign-in", async () => {
    expect(await errorCode(null, `{ accountExport }`)).toBe("UNAUTHENTICATED");
    expect(await errorCode(null, PREVIEW, { data: "{}" })).toBe("UNAUTHENTICATED");
  });
});

describe("limits per person", () => {
  const owner = () => new mongoose.Types.ObjectId(ann);
  /** Fills Ann up to `n` documents of a model without going through the API. */
  const fill = (n: number, make: (i: number) => object) =>
    Array.from({ length: n }, (_, i) => ({ ownerId: owner(), ...make(i) }));

  it("stops adding accounts past ACCOUNT_LIMIT, one at a time, in bulk or by import", async () => {
    const keys = positionsAfter(null, ACCOUNT_LIMIT - 1);
    await GoAccountModel.insertMany(
      fill(ACCOUNT_LIMIT - 1, (i) => ({ name: `A${i}`, positions: { GENERAL: keys[i] } })),
    );
    await addAccount(ann, { name: "Last" });
    const result = await exec(
      ann,
      `mutation { createAccount(input: { name: "One Too Many" }) { accounts { id } } }`,
    );
    expect(result.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    expect(result.errors?.[0]?.message).toBe(`You can have at most 1,000 accounts`);
    const bulk = await exec(
      ann,
      `mutation { createBulkAccounts(prefix: "b", last: 1, digits: 1, startAt: 1) { created } }`,
    );
    expect(bulk.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const file = { format: "celadon-accounts", version: 1, accounts: [{ name: "Imported" }] };
    const imported = await exec(
      ann,
      `mutation ($data: String!) { importAccounts(data: $data) { me { id } } }`,
      { data: JSON.stringify(file) },
    );
    expect(imported.errors?.[0]?.message).toBe(`You can have at most 1,000 accounts`);
    expect(await GoAccountModel.countDocuments({ ownerId: ann })).toBe(ACCOUNT_LIMIT);
    // Bob has his own room.
    await addAccount(bob, { name: "Brock" });
  });

  it("stops adding groups, notes and Outbox entries past their limits", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const accountId = new mongoose.Types.ObjectId(ash.id);
    await AccountGroupModel.insertMany(
      fill(GROUP_LIMIT, (i) => ({ name: `G${i}`, nameKey: `g${i}`, color: "PINK" })),
    );
    expect(
      await errorCode(ann, `mutation { createGroup(input: { name: "More" }) { groups { id } } }`),
    ).toBe("BAD_USER_INPUT");

    await NoteModel.insertMany(fill(NOTE_LIMIT, () => ({ accountId, tab: "GENERAL", text: "x" })));
    expect(
      await errorCode(
        ann,
        `mutation ($id: ID!) { createNote(accountId: $id, tab: GENERAL, text: "y") { me { id } } }`,
        { id: ash.id },
      ),
    ).toBe("BAD_USER_INPUT");

    await TradeFodderModel.insertMany(
      fill(OUTBOX_ENTRY_LIMIT, (i) => ({
        accountId,
        pokemon: { pokemonId: "EEVEE" },
        key: `k${i}`,
      })),
    );
    const ADD = `mutation ($a: ID!, $p: OwnedPokemonInput!) {
      addTradeFodder(accountId: $a, pokemon: $p) { tradeFodder { quantity } } }`;
    expect(await errorCode(ann, ADD, { a: ash.id, p: { pokemonId: "MEWTWO" } })).toBe(
      "BAD_USER_INPUT",
    );
  });
});

describe("deleteUser", () => {
  it("deletes the user and everything of theirs, leaving others alone", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    await run(
      ann,
      `mutation ($id: ID!) { createNote(accountId: $id, tab: GENERAL, text: "hi") { me { id } } }`,
      { id: ash.id },
    );
    await run(ann, `mutation { createGroup(input: { name: "Team" }) { groups { id } } }`);
    await tagId(ann, "Trade"); // the default tags
    const owner = new mongoose.Types.ObjectId(ann);
    await RaidedBossModel.create({ ownerId: owner, accountId: ash.id, key: "LAPRAS|SHADOW" });
    await EmailTokenModel.create({
      userId: owner,
      kind: "verify",
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
    });
    await SignInFailureModel.create({
      email: "ann@example.com",
      count: 2,
      expiresAt: new Date(Date.now() + 60_000),
    });
    await RateLimitModel.create({
      key: `feedback:${ann}`,
      count: 1,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const brock = await addAccount(bob, { name: "Brock" });

    expect(await deleteUser(ann)).toBe(true);
    for (const model of Object.values(mongoose.models)) {
      if (model.schema.path("ownerId")) {
        expect(await model.countDocuments({ ownerId: owner }), model.modelName).toBe(0);
      }
    }
    expect(await UserModel.exists({ _id: owner })).toBeNull();
    expect(await EmailTokenModel.countDocuments({ userId: owner })).toBe(0);
    expect(await SignInFailureModel.countDocuments({ email: "ann@example.com" })).toBe(0);
    expect(await RateLimitModel.countDocuments({ key: `feedback:${ann}` })).toBe(0);
    expect(await names(bob)).toEqual([brock.name]);
    expect(await deleteUser(ann)).toBe(false);
    expect(await deleteUser("not an id")).toBe(false);
  });
});

describe("Currently Working On", () => {
  const BOARDS = `{ me { workingOnBoards { id name tagIds tabs accountIds highOnly } } }`;
  const NOTE = `mutation ($id: ID!, $text: String!, $tab: NoteTab!) {
    createNote(accountId: $id, tab: $tab, text: $text) { account { notes { id text } } }
  }`;
  const PIN = `mutation ($id: ID!, $boardId: ID, $beforeId: ID, $afterId: ID) {
    pinNote(id: $id, boardId: $boardId, beforeId: $beforeId, afterId: $afterId) {
      me { notes { id pinBoardId pinPosition } }
    }
  }`;
  const ADD = `mutation ($input: WorkingOnBoardInput!) {
    createWorkingOnBoard(input: $input) { workingOnBoards { id name tagIds tabs accountIds highOnly } }
  }`;
  const input = (name: string, filter: object = {}) => ({
    name,
    tagIds: [],
    tabs: [],
    accountIds: [],
    highOnly: false,
    ...filter,
  });

  async function addNote(userId: string, accountId: string, text: string, tab = "GENERAL") {
    const data = await run(userId, NOTE, { id: accountId, text, tab });
    return data.createNote.account.notes.find((n: { text: string }) => n.text === text).id;
  }

  /** The note ids pinned to `boardId`, in order. */
  async function pinned(userId: string, boardId: string): Promise<string[]> {
    const { me } = await run(userId, `{ me { notes { id pinBoardId pinPosition } } }`);
    return me.notes
      .filter((n: { pinBoardId: string | null }) => n.pinBoardId === boardId)
      .sort((a: { pinPosition: string }, b: { pinPosition: string }) =>
        a.pinPosition < b.pinPosition ? -1 : 1,
      )
      .map((n: { id: string }) => n.id);
  }

  it("start with one Pinned board, made once", async () => {
    const first = (await run(ann, BOARDS)).me.workingOnBoards;
    expect(first).toEqual([
      {
        id: expect.any(String),
        name: "Pinned",
        tagIds: [],
        tabs: [],
        accountIds: [],
        highOnly: false,
      },
    ]);
    expect((await run(ann, BOARDS)).me.workingOnBoards[0].id).toBe(first[0].id);
  });

  it("pin to the top of the first board, move between neighbours, and unpin", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const [a, b, c] = [
      await addNote(ann, ash.id, "A"),
      await addNote(ann, ash.id, "B"),
      await addNote(ann, ash.id, "C"),
    ];
    const boardId = (await run(ann, BOARDS)).me.workingOnBoards[0].id;
    for (const id of [a, b, c]) await run(ann, PIN, { id });
    expect(await pinned(ann, boardId)).toEqual([c, b, a]);
    await run(ann, PIN, { id: c, boardId, beforeId: a });
    expect(await pinned(ann, boardId)).toEqual([b, a, c]);
    await run(ann, PIN, { id: a, afterId: b });
    expect(await pinned(ann, boardId)).toEqual([a, b, c]);
    await run(ann, `mutation ($id: ID!) { unpinNote(id: $id) { me { id } } }`, { id: b });
    expect(await pinned(ann, boardId)).toEqual([a, c]);
  });

  it("unpin a note marked done, and refuse pinning a done one", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const id = await addNote(ann, ash.id, "Raid");
    const boardId = (await run(ann, BOARDS)).me.workingOnBoards[0].id;
    await run(ann, PIN, { id });
    const done = `mutation ($id: ID!) { updateNote(id: $id, done: true) { me { id } } }`;
    await run(ann, done, { id });
    expect(await pinned(ann, boardId)).toEqual([]);
    expect(await errorCode(ann, PIN, { id })).toBe("BAD_USER_INPUT");
  });

  it("add, edit, reorder and delete boards; a deleted board's notes move to the first left", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const tag = await tagId(ann, "Trade");
    const pinnedBoard = (await run(ann, BOARDS)).me.workingOnBoards[0].id;
    const added = await run(ann, ADD, {
      input: input("  Raid   Day ", { tagIds: [tag], tabs: ["BATTLE"], accountIds: [ash.id] }),
    });
    const raid = added.createWorkingOnBoard.workingOnBoards[1];
    expect(raid).toMatchObject({
      name: "Raid Day",
      tagIds: [tag],
      tabs: ["BATTLE"],
      accountIds: [ash.id],
      highOnly: false,
    });

    const edited = await run(
      ann,
      `mutation ($id: ID!, $input: WorkingOnBoardInput!) {
        updateWorkingOnBoard(id: $id, input: $input) { workingOnBoards { name highOnly tabs } }
      }`,
      { id: raid.id, input: input("Raids", { highOnly: true }) },
    );
    expect(edited.updateWorkingOnBoard.workingOnBoards[1]).toEqual({
      name: "Raids",
      highOnly: true,
      tabs: [],
    });

    const order = `mutation ($ids: [ID!]!) { setWorkingOnBoardOrder(ids: $ids) { workingOnBoards { name } } }`;
    const moved = await run(ann, order, { ids: [raid.id, pinnedBoard] });
    expect(moved.setWorkingOnBoardOrder.workingOnBoards).toEqual([
      { name: "Raids" },
      { name: "Pinned" },
    ]);
    expect(await errorCode(ann, order, { ids: [raid.id] })).toBe("BAD_USER_INPUT");

    // The pin button now puts notes on Raids, the first board.
    const [a, b, c] = [
      await addNote(ann, ash.id, "A"),
      await addNote(ann, ash.id, "B"),
      await addNote(ann, ash.id, "C"),
    ];
    await run(ann, PIN, { id: a });
    expect(await pinned(ann, raid.id)).toEqual([a]);
    await run(ann, PIN, { id: b, boardId: pinnedBoard });
    await run(ann, PIN, { id: c, boardId: pinnedBoard, beforeId: b });

    const remove = `mutation ($id: ID!) { deleteWorkingOnBoard(id: $id) { workingOnBoards { id } notes { id pinBoardId } } }`;
    const deleted = await run(ann, remove, { id: pinnedBoard });
    expect(deleted.deleteWorkingOnBoard.workingOnBoards).toEqual([{ id: raid.id }]);
    expect(await pinned(ann, raid.id)).toEqual([a, b, c]);
    expect(await errorCode(ann, remove, { id: raid.id })).toBe("BAD_USER_INPUT");
  });

  it("drop deleted tags and accounts from board filters", async () => {
    const ash = await addAccount(ann, { name: "Ash" });
    const misty = await addAccount(ann, { name: "Misty" });
    const tag = await tagId(ann, "Trade");
    await run(ann, ADD, {
      input: input("Mixed", { tagIds: [tag], accountIds: [ash.id, misty.id] }),
    });
    await run(ann, `mutation ($id: ID!) { deleteNoteTag(id: $id) { id } }`, { id: tag });
    await run(ann, `mutation ($id: ID!) { deleteAccount(id: $id) { id } }`, { id: misty.id });
    const board = (await run(ann, BOARDS)).me.workingOnBoards[1];
    expect(board).toMatchObject({ tagIds: [], accountIds: [ash.id] });
  });

  it("refuse bad boards, too many, and anything of someone else's", async () => {
    expect(await errorCode(ann, ADD, { input: input("  ") })).toBe("BAD_USER_INPUT");
    for (let i = 1; i < 12; i++) await run(ann, ADD, { input: input(`Board ${i}`) });
    expect(await errorCode(ann, ADD, { input: input("One more") })).toBe("BAD_USER_INPUT");

    const bobs = await addAccount(bob, { name: "Brock" });
    const bobNote = await addNote(bob, bobs.id, "Mine");
    const bobBoard = (await run(bob, BOARDS)).me.workingOnBoards[0].id;
    expect(await errorCode(ann, PIN, { id: bobNote })).toBe("NOT_FOUND");
    const ash = await addAccount(ann, { name: "Ash" });
    const note = await addNote(ann, ash.id, "Ours");
    expect(await errorCode(ann, PIN, { id: note, boardId: bobBoard })).toBe("NOT_FOUND");
    const annBoard = (await run(ann, BOARDS)).me.workingOnBoards[0].id;
    expect(
      await errorCode(
        ann,
        `mutation ($id: ID!, $input: WorkingOnBoardInput!) { updateWorkingOnBoard(id: $id, input: $input) { id } }`,
        { id: annBoard, input: input("Theirs", { accountIds: [bobs.id] }) },
      ),
    ).toBe("NOT_FOUND");
  });
  describe("in the export file", () => {
    const IMPORT = `mutation ($data: String!) { importAccounts(data: $data) {
      summary { accounts newBoards newTags warnings } } }`;
    const exportOf = async (userId: string) =>
      (await run(userId, `{ accountExport }`)).accountExport as string;
    const done = `mutation ($id: ID!) { updateNote(id: $id, done: true) { me { id } } }`;

    /** Ann: Ash and Brock, a Raids board (filtered) after Pinned, and pins on both. */
    async function annWithPins() {
      const ash = await addAccount(ann, { name: "Ash" });
      const brock = await addAccount(ann, { name: "Brock" });
      const pinnedBoard = (await run(ann, BOARDS)).me.workingOnBoards[0].id;
      const filter = {
        tagIds: [await tagId(ann, "Trade")],
        tabs: ["BATTLE"],
        accountIds: [brock.id],
      };
      const raids = (await run(ann, ADD, { input: input("Raids", { ...filter, highOnly: true }) }))
        .createWorkingOnBoard.workingOnBoards[1].id;
      const a = await addNote(ann, ash.id, "A");
      const b = await addNote(ann, brock.id, "B");
      const c = await addNote(ann, ash.id, "C");
      const d = await addNote(ann, ash.id, "D");
      await run(ann, PIN, { id: a, boardId: raids });
      await run(ann, PIN, { id: b, boardId: raids }); // On top: B, A.
      await run(ann, PIN, { id: c, boardId: pinnedBoard });
      await run(ann, PIN, { id: d, boardId: pinnedBoard });
      await run(ann, done, { id: d }); // Done, so unpinned.
      return { pinnedBoard, raids };
    }

    /** The texts of the notes pinned to `boardId`, in order. */
    async function pinnedTexts(userId: string, boardId: string) {
      const ids = await pinned(userId, boardId);
      const { me } = await run(userId, `{ me { notes { id text } } }`);
      const text = new Map(me.notes.map((n: { id: string; text: string }) => [n.id, n.text]));
      return ids.map((id) => text.get(id));
    }

    it("carry the boards with their filters, and each pinned note's board and order", async () => {
      await annWithPins();
      const file = JSON.parse(await exportOf(ann));
      expect(file.workingOnBoards).toEqual([
        { name: "Pinned", tags: [], tabs: [], accounts: [], highOnly: false },
        { name: "Raids", tags: ["Trade"], tabs: ["BATTLE"], accounts: ["Brock"], highOnly: true },
      ]);
      const pins = Object.fromEntries(
        file.accounts.flatMap((a: { notes: { text: string; pin: unknown }[] }) =>
          a.notes.map((n) => [n.text, n.pin]),
        ),
      );
      expect(pins).toEqual({
        A: { board: 1, order: 1 },
        B: { board: 1, order: 0 },
        C: { board: 0, order: 0 },
        D: null,
      });
    });

    it("import into another login: boards matched by name or added, pins after its own", async () => {
      await annWithPins();
      const data = await exportOf(ann);
      const misty = await addAccount(bob, { name: "Misty" });
      const mine = await addNote(bob, misty.id, "Mine");
      await run(bob, PIN, { id: mine });

      const { summary } = (await run(bob, IMPORT, { data })).importAccounts;
      expect(summary).toMatchObject({ accounts: ["Ash", "Brock"], newBoards: ["Raids"] });
      const boards = (await run(bob, BOARDS)).me.workingOnBoards;
      expect(boards.map((b: { name: string }) => b.name)).toEqual(["Pinned", "Raids"]);
      const brock = (await run(bob, `{ me { accounts { id name } } }`)).me.accounts.find(
        (a: { name: string }) => a.name === "Brock",
      );
      expect(boards[1]).toMatchObject({
        tagIds: [await tagId(bob, "Trade")],
        tabs: ["BATTLE"],
        accountIds: [brock.id],
        highOnly: true,
      });
      expect(await pinnedTexts(bob, boards[0].id)).toEqual(["Mine", "C"]);
      expect(await pinnedTexts(bob, boards[1].id)).toEqual(["B", "A"]);
    });

    it("past the board limit, put the pins on the first board and say so", async () => {
      await annWithPins();
      const data = await exportOf(ann);
      await run(bob, BOARDS);
      for (let i = 2; i <= 12; i++) await run(bob, ADD, { input: input(`Board ${i}`) });

      const { summary } = (await run(bob, IMPORT, { data })).importAccounts;
      expect(summary.newBoards).toEqual([]);
      expect(summary.warnings).toEqual([
        expect.stringContaining("you can have up to 12 on Currently Working On"),
      ]);
      const first = (await run(bob, BOARDS)).me.workingOnBoards[0].id;
      expect(await pinnedTexts(bob, first)).toEqual(["C", "B", "A"]);
    });
  });
});
