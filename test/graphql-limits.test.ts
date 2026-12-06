import { readFileSync } from "node:fs";
import { buildSchema, Kind, parse, validate, type DocumentNode } from "graphql";
import { describe, expect, it } from "vitest";
import { QUERY_LIMITS, QUERY_TOO_LARGE, queryLimitsRule } from "../src/server/graphql/limits";
import { schema } from "../src/server/graphql/schema";
import { createGraphQLServer } from "../src/server/graphql/yoga";

// The limits on one GraphQL request (src/server/graphql/limits.ts) and the server's other guards
// (src/server/graphql/yoga.ts). None of these reach the database.

/** Every graphql(`…`) in src/client/operations.ts, in one document so fragments resolve. */
function appOperations(): DocumentNode {
  const source = readFileSync(new URL("../src/client/operations.ts", import.meta.url), "utf8");
  const bodies = [...source.matchAll(/graphql\(`([\s\S]*?)`\)/g)].map((m) => m[1]);
  expect(bodies.length).toBeGreaterThan(50);
  return parse(bodies.join("\n"));
}

const problems = (source: string) =>
  validate(schema, parse(source), [queryLimitsRule]).map((e) => ({
    message: e.message,
    code: e.extensions?.code,
  }));

describe("queryLimitsRule", () => {
  it("lets every operation the app sends through", () => {
    const doc = appOperations();
    const operations = doc.definitions.filter((d) => d.kind === Kind.OPERATION_DEFINITION);
    expect(operations.length).toBeGreaterThan(50);
    expect(validate(schema, doc, [queryLimitsRule])).toEqual([]);
  });

  it("refuses a list inside a list of the same type (notes → account → notes)", () => {
    const loop = {
      message: "This query asks for a list of Note inside a list of Note",
      code: QUERY_TOO_LARGE,
    };
    expect(problems(`{ me { notes { account { notes { id } } } } }`)).toEqual([loop]);
    expect(problems(`{ me { accounts { notes { account { notes { id } } } } } }`)).toEqual([loop]);
    // Different lists one inside the other are fine.
    expect(problems(`{ me { accounts { notes { tags { id } } } } }`)).toEqual([]);
  });

  it("refuses too many aliases and too many fields, counting fragments each time", () => {
    const aliases = Array.from({ length: QUERY_LIMITS.aliases + 1 }, (_, i) => `a${i}: me { id }`);
    expect(problems(`{ ${aliases.join(" ")} }`)[0]?.code).toBe(QUERY_TOO_LARGE);

    const fields = Array.from({ length: 60 }, () => "id name email").join(" ");
    const uses = Array.from({ length: 3 }, () => "...F").join(" ");
    expect(problems(`{ me { ${uses} } } fragment F on User { ${fields} }`)).toEqual([
      {
        message: `This query asks for too many fields (at most ${QUERY_LIMITS.fields})`,
        code: QUERY_TOO_LARGE,
      },
    ]);
  });

  it("refuses nesting deeper than the limit, counting fragments as no level", () => {
    // A chain with no lists, so only depth can stop it.
    const chain = buildSchema(`type Query { node: Node } type Node { id: ID next: Node }`);
    const nested = (levels: number) => {
      let selection = "id";
      for (let i = 2; i < levels; i++) selection = `next { ...on Node { ${selection} } }`;
      return parse(`{ node { ${selection} } }`);
    };
    expect(validate(chain, nested(QUERY_LIMITS.depth), [queryLimitsRule])).toEqual([]);
    expect(validate(chain, nested(QUERY_LIMITS.depth + 1), [queryLimitsRule])[0]?.message).toBe(
      `This query is nested too deeply (at most ${QUERY_LIMITS.depth} levels)`,
    );
  });
});

describe("the GraphQL server", () => {
  const server = (production: boolean) =>
    createGraphQLServer({ endpoint: "/api/graphql", getUserId: async () => null, production });
  const post = (production: boolean, body: string, type: string) =>
    server(production).fetch("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": type },
      body,
    });

  it("refuses posts that aren't JSON, which a form on another site could send", async () => {
    for (const type of ["application/x-www-form-urlencoded", "text/plain", "multipart/form-data"]) {
      const res = await post(false, "query={me{id}}", type);
      expect(res.status, type).toBe(415);
    }
  });

  it("gives no other site permission to call it (CORS)", async () => {
    const preflight = await server(true).fetch("http://localhost/api/graphql", {
      method: "OPTIONS",
      headers: {
        origin: "https://evil.example",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    expect(preflight.headers.get("access-control-allow-origin")).toBeNull();
    expect(preflight.headers.get("access-control-allow-credentials")).toBeNull();
    const res = await server(true).fetch("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ query: "{ me { id } }" }),
    });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("turns introspection off in production", async () => {
    const res = await post(
      true,
      JSON.stringify({ query: "{ __schema { types { name } } }" }),
      "application/json",
    );
    const body = await res.json();
    expect(body.errors?.[0]?.message).toMatch(/introspection/i);
  });

  it("refuses a query over the limits before running it", async () => {
    const res = await post(
      true,
      JSON.stringify({ query: "{ me { notes { account { notes { id } } } } }" }),
      "application/json",
    );
    const body = await res.json();
    expect(body.errors?.[0]?.extensions?.code).toBe(QUERY_TOO_LARGE);
  });
});
