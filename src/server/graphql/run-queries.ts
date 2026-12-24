import { addTypenameToDocument } from "@apollo/client/utilities";
import { execute } from "graphql";
import type { Answer, PageQuery } from "../../client/page-queries";
import { connectDb } from "../db/connect";
import type { RunLater } from "../pokemon";
import { createContext } from "./context";
import { schema } from "./schema";

/** How long to wait for one answer before giving up on it. */
export const PAGE_QUERY_LIMIT_MS = 3_000;

/**
 * Starts the app's own queries for `userId` on this server, without an HTTP request, sharing one
 * set of loaders. Each answer is what the API would have sent the browser (`__typename` included),
 * or null if it failed or took longer than `limitMs`: the page then asks for it itself, and shows
 * what went wrong. The answers never reject. `later` queries start once the others are done.
 */
export function runQueries(
  userId: string,
  queries: readonly PageQuery[],
  { runLater, limitMs = PAGE_QUERY_LIMIT_MS }: { runLater?: RunLater; limitMs?: number } = {},
): Promise<Answer>[] {
  const contextValue = createContext(userId, runLater);
  const answer = async ({ query, variables }: PageQuery): Promise<Answer> => {
    await connectDb();
    const { data, errors } = await execute({
      schema,
      document: addTypenameToDocument(query),
      variableValues: variables,
      contextValue,
    });
    return errors || !data ? null : JSON.stringify(data);
  };
  const inTime = (query: PageQuery) => {
    let timer: ReturnType<typeof setTimeout>;
    const tooSlow = new Promise<null>((resolve) => {
      timer = setTimeout(resolve, limitMs, null);
    });
    return Promise.race([answer(query).catch(() => null), tooSlow]).finally(() =>
      clearTimeout(timer),
    );
  };
  const first = new Map(queries.filter((q) => !q.later).map((q) => [q, inTime(q)]));
  const firstDone = Promise.all(first.values());
  return queries.map((query) => first.get(query) ?? firstDone.then(() => inTime(query)));
}
