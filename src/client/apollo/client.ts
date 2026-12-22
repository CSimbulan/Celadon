import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from "@apollo/client";
import { Observable } from "rxjs";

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

let browserClient: { userId: string; client: ApolloClient } | undefined;

/**
 * The Apollo client for the signed-in user `userId`.
 *
 * Client components also render on the server. There, use a throwaway client whose link never
 * resolves, so pages render their loading state and fetch in the browser.
 *
 * In the browser, each signed-in user gets their own client and cache. Signing out and in is a
 * client-side navigation, not a page load, so a single shared cache would show the next person
 * whatever the previous one had loaded.
 */
export function getApolloClient(userId: string): ApolloClient {
  if (typeof window === "undefined") {
    return new ApolloClient({
      ssrMode: true,
      link: new ApolloLink(() => new Observable(() => {})),
      cache: makeCache(),
    });
  }
  if (browserClient?.userId !== userId) {
    // A different person signed in: drop the previous user's cached data entirely.
    browserClient?.client.stop();
    void browserClient?.client.clearStore();
    browserClient = {
      userId,
      client: new ApolloClient({
        link: new HttpLink({ uri: "/api/graphql", credentials: "same-origin" }),
        cache: makeCache(),
      }),
    };
  }
  return browserClient.client;
}
