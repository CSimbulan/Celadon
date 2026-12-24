import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from "@apollo/client";
import { getOperationAST, OperationTypeNode } from "graphql";
import { finalize, from, Observable, of, switchMap, tap } from "rxjs";
import { pageQueries, type PageData } from "../page-queries";

function makeCache() {
  return new InMemoryCache({
    typePolicies: {
      // Lists come back complete from the server (or from optimistic responses), so replace them.
      User: {
        fields: {
          accounts: { merge: false },
          notes: { merge: false },
          noteTags: { merge: false },
          luckyPairs: { merge: false },
          tradeFodder: { merge: false },
          bulkTradeFodder: { merge: false },
          gyms: { merge: false },
          medals: { merge: false },
          groups: { merge: false },
          wishlistColumns: { merge: false },
          workingOnBoards: { merge: false },
          // One object with no id, always sent whole.
          homeSettings: { merge: true },
        },
      },
      GoAccount: {
        fields: {
          notes: { merge: false },
          battleParties: { merge: false },
          medalProgress: { merge: false },
          wishlist: { merge: false },
          raidedBosses: { merge: false },
        },
      },
      // One per boss, whoever has beaten it.
      RaidBoss: { keyFields: ["key"] },
      AccountGroup: { fields: { tags: { merge: false } } },
      Note: { fields: { tags: { merge: false } } },
      BattleParty: { fields: { members: { merge: false } } },
      WishlistMark: { fields: { slots: { merge: false } } },
      UnownCollection: {
        fields: Object.fromEntries(
          ["normal", "shiny", "lucky", "xxl", "xxs"].map((v) => [v, { merge: false }]),
        ),
      },
    },
  });
}

/**
 * For rendering on the server, and for the first render in the browser, which has to match it: its
 * questions are never answered, so pages render their loading state.
 */
export const makeWaitingClient = () =>
  new ApolloClient({
    ssrMode: true,
    link: new ApolloLink(() => new Observable(() => {})),
    cache: makeCache(),
  });

/**
 * localStorage key: until when an edit was still being saved in this browser (a time in ms). An
 * edit gets EDIT_LIMIT_MS when it starts, and the real time once it's saved.
 */
export const EDITING_UNTIL_KEY = "celadon-editing-until";
const EDIT_LIMIT_MS = 30_000;

function setEditingUntil(time: number) {
  try {
    localStorage.setItem(EDITING_UNTIL_KEY, String(time));
  } catch {
    // No storage: a page loaded right after an edit may show the value from before it.
  }
}

/**
 * Whether an edit was still being saved when this page started loading (a refresh right after an
 * edit, here or in another tab). The data sent along with the page can then be from before it.
 */
export function editedDuringLoad(loadStarted = performance.timeOrigin): boolean {
  try {
    return Number(localStorage.getItem(EDITING_UNTIL_KEY)) >= loadStarted;
  } catch {
    return false;
  }
}

/**
 * Holds a question back while an edit is still being saved, and asks it once that's done.
 * Otherwise leaving a page right after an edit could bring back the value from before it: the next
 * page's question can overtake the edit, and its older answer would replace the newer one.
 */
export function askAfterEdits(): ApolloLink {
  const saving = new Set<Promise<void>>();
  /** Until when an edit that got no answer (the connection was lost) may still be being saved. */
  let lostUntil = 0;
  return new ApolloLink((operation, forward) => {
    if (operation.operationType === OperationTypeNode.MUTATION) {
      let saved!: () => void;
      const edit = new Promise<void>((resolve) => (saved = resolve));
      saving.add(edit);
      const limit = Date.now() + EDIT_LIMIT_MS;
      setEditingUntil(limit);
      let answered = false;
      return forward(operation).pipe(
        tap(() => (answered = true)),
        finalize(() => {
          saving.delete(edit);
          if (!answered) lostUntil = limit;
          if (saving.size === 0) setEditingUntil(Math.max(Date.now(), lostUntil));
          saved();
        }),
      );
    }
    if (saving.size === 0) return forward(operation);
    return from(Promise.all(saving)).pipe(switchMap(() => forward(operation)));
  });
}

/** How long an answer sent along with the page can be used: after that it's better to ask. */
const PAGE_DATA_MS = 10_000;

const questionKey = (name: string | undefined, variables: Record<string, unknown> = {}) =>
  `${name} ${JSON.stringify(variables)}`;

/**
 * Answers a page's first questions with what the server sends right behind the page, instead of
 * asking the API. Each answer is used once, and only while it's fresh: none after an edit, or
 * once the page has been open for a while.
 */
export function answerFromPage({ path, hiddenSections, answers }: PageData): ApolloLink {
  const unused = new Map(
    pageQueries(path, hiddenSections).map(({ query, variables }, i) => [
      questionKey(getOperationAST(query)?.name?.value, variables),
      answers[i],
    ]),
  );
  setTimeout(() => unused.clear(), PAGE_DATA_MS);
  return new ApolloLink((operation, forward) => {
    if (operation.operationType === OperationTypeNode.MUTATION) unused.clear();
    const key = questionKey(operation.operationName, operation.variables);
    const answer = unused.get(key);
    if (!answer) return forward(operation);
    unused.delete(key);
    // React hands over its own kind of promise, whose `then` returns nothing: RxJS needs a real one.
    return from(Promise.resolve(answer)).pipe(
      switchMap((json) => (json ? of({ data: JSON.parse(json) }) : forward(operation))),
    );
  });
}

let browserClient: { userId: string; client: ApolloClient } | undefined;
/** Whether this page load's data has had its turn: later on it would be old. */
let usedPageData = false;

/**
 * The Apollo client in the browser for the signed-in user `userId`. `pageData` is what the server
 * sends along with the page, for the first client of a page load.
 *
 * Each signed-in user gets their own client and cache. Signing out and in is a client-side
 * navigation, not a page load, so a single shared cache would show the next person whatever the
 * previous one had loaded.
 */
export function getApolloClient(userId: string, pageData?: PageData | null): ApolloClient {
  if (browserClient?.userId !== userId) {
    // A different person signed in: drop the previous user's cached data entirely.
    browserClient?.client.stop();
    void browserClient?.client.clearStore();
    const links = [
      ...(pageData && !usedPageData && !editedDuringLoad() ? [answerFromPage(pageData)] : []),
      askAfterEdits(),
      new HttpLink({ uri: "/api/graphql", credentials: "same-origin" }),
    ];
    usedPageData = true;
    browserClient = {
      userId,
      client: new ApolloClient({ link: ApolloLink.from(links), cache: makeCache() }),
    };
  }
  return browserClient.client;
}

/**
 * Starts loading what the page at `path` needs, unless it's already there. The page's own
 * `useQuery` then joins the question already on its way.
 */
export function preparePage(client: ApolloClient, path: string) {
  for (const { query, variables } of pageQueries(path)) {
    // If it fails, the page asks again and shows what went wrong.
    client.query({ query, variables }).catch(() => {});
  }
}
