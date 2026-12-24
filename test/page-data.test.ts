import { getOperationAST } from "graphql";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pageQueries } from "../src/client/page-queries";
import { DashboardQuery, NoteTagsQuery, RisingStarAccountQuery } from "../src/client/operations";
import { HOME_SECTIONS, type HomeSection } from "../src/lib/home";
import { DASHBOARD_TABS } from "../src/lib/tabs";
import { TOOLS } from "../src/lib/tools";
import { connectDb } from "../src/server/db/connect";
import { GoAccountModel, UserModel } from "../src/server/db/models";
import { runQueries } from "../src/server/graphql/run-queries";
import { createGraphQLServer } from "../src/server/graphql/yoga";

// The data the server sends right behind each page, so the browser doesn't ask for it separately
// (src/client/apollo/client.test.ts covers how the browser uses it).

const ID = "0123456789abcdef01234567";
const names = (path: string, hidden?: readonly HomeSection[]) =>
  pageQueries(path, hidden).map(({ query }) => getOperationAST(query)?.name?.value);

describe("pageQueries", () => {
  it.each([...DASHBOARD_TABS.filter((t) => t.ready), ...TOOLS].map((t) => t.href))(
    "knows what %s needs, filtered or not",
    (href) => {
      expect(names(href)[0]).toBe("SideNav");
      expect(names(href).length).toBeGreaterThan(1);
      expect(names(`${href}/${ID}`)).toEqual(expect.arrayContaining(names(href)));
    },
  );

  it("tells pages under a tab apart", () => {
    expect(names("/battle/fire")).toEqual(["SideNav", "BattleParties"]);
    expect(names(`/wishlist/pages/${ID}`)).toEqual(["SideNav", "Wishlist"]);
    expect(names("/outbox")).toEqual(["SideNav", "TradeFodder"]);
    expect(names("/outbox/bulk")).toEqual(["SideNav", "BulkTradeFodder"]);
    expect(names("/tags")).toEqual(["SideNav", "NoteTags"]);
    expect(names("/settings")).toEqual(["SideNav"]);
  });

  it("includes Home's tracker sections that aren't hidden, when it's known which are", () => {
    expect(names("/home")).toEqual(["SideNav", "Home", "NoteTags"]);
    expect(names("/home", [])).toHaveLength(9);
    expect(names("/home", ["LUCKY", "WISHLIST", "DUE"]).slice(3)).toEqual([
      "BattleParties",
      "Unown",
      "Medals",
      "Gyms",
    ]);
    expect(names("/home", HOME_SECTIONS)).toEqual(["SideNav", "Home", "NoteTags"]);
  });
});

describe("runQueries", () => {
  let mongo: MongoMemoryServer;
  let ann: string;
  let bobsAccount: string;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await connectDb(mongo.getUri("celadon-page-data-test"));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
  beforeEach(async () => {
    await mongoose.connection.db!.dropDatabase();
    const [a, b] = await UserModel.create([
      { email: "ann@example.com", name: "Ann" },
      { email: "bob@example.com", name: "Bob" },
    ]);
    ann = a!._id.toString();
    await GoAccountModel.create({ ownerId: a!._id, name: "Ash", team: "VALOR" });
    const other = await GoAccountModel.create({ ownerId: b!._id, name: "Brock", team: "MYSTIC" });
    bobsAccount = other._id.toString();
  });

  it("gives exactly what the API would have sent the browser", async () => {
    const [answer] = await Promise.all(runQueries(ann, [{ query: DashboardQuery }]));
    const yoga = createGraphQLServer({ endpoint: "/api/graphql", getUserId: async () => ann });
    const { ApolloClient, HttpLink, InMemoryCache } = await import("@apollo/client");
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new HttpLink({
        uri: "http://celadon.test/api/graphql",
        fetch: async (url, init) => yoga.fetch(new Request(url, init)),
      }),
    });
    const { data } = await client.query({ query: DashboardQuery });
    expect(JSON.parse(answer!)).toEqual(data);
    // Only Ann's own accounts.
    expect(data!.me.accounts.map((a) => a.name)).toEqual(["Ash"]);
  });

  it("leaves out an answer that fails, and still gives the others", async () => {
    const answers = await Promise.all(
      runQueries(ann, [
        { query: RisingStarAccountQuery, variables: { id: bobsAccount } },
        { query: NoteTagsQuery },
      ]),
    );
    expect(answers[0]).toBeNull();
    expect(JSON.parse(answers[1]!)).toHaveProperty("me.noteTags");
  });

  it("loads what's further down the page after the rest", async () => {
    const done: string[] = [];
    const answers = runQueries(ann, [
      { query: NoteTagsQuery, later: true },
      { query: DashboardQuery },
    ]);
    await Promise.all([
      answers[0]!.then((answer) => done.push(answer!.includes("noteTags") ? "tags" : "?")),
      answers[1]!.then((answer) => done.push(answer!.includes("Ash") ? "accounts" : "?")),
    ]);
    expect(done).toEqual(["accounts", "tags"]);
  });

  it("gives up on an answer that takes too long", async () => {
    const answers = await Promise.all(runQueries(ann, [{ query: DashboardQuery }], { limitMs: 0 }));
    expect(answers).toEqual([null]);
  });
});
