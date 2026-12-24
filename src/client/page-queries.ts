// What each signed-in page asks the API for as it opens. The server starts these with the page and
// sends the answers right behind it (src/server/page-data.ts), and a click on a link starts them
// before the new page is there (Providers.tsx). A page still asks for its own data with `useQuery`: anything
// missing here only means it shows Loading first.

import type { TypedDocumentNode } from "@apollo/client";
import type { HomeSection } from "../lib/home";
import { splitScopedPath } from "../lib/scope-path";
import {
  BattlePartiesQuery,
  BulkTradeFodderQuery,
  DashboardQuery,
  GymsQuery,
  HomeQuery,
  LuckyAccountQuery,
  LuckyChartQuery,
  MedalsQuery,
  NoteTagsQuery,
  RaidBossesQuery,
  RisingStarAccountQuery,
  RisingStarQuery,
  SideNavQuery,
  TradeFodderQuery,
  UnownQuery,
  WishlistQuery,
} from "./operations";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any query's own data and variables
type AnyQuery = TypedDocumentNode<any, any>;
export type PageQuery = {
  query: AnyQuery;
  variables?: Record<string, unknown>;
  /** Further down the page: loaded after the rest, so it doesn't hold that up. */
  later?: boolean;
};

/** Home's tracker sections, each with its tab's own query (HomeTrackers.tsx). */
const HOME_TRACKERS: [HomeSection, AnyQuery][] = [
  ["LUCKY", LuckyChartQuery],
  ["BATTLE", BattlePartiesQuery],
  ["WISHLIST", WishlistQuery],
  ["UNOWN", UnownQuery],
  ["MEDALS", MedalsQuery],
  ["GYMS", GymsQuery],
];

function queriesFor(path: string, hiddenSections?: readonly HomeSection[]): PageQuery[] {
  if (path === "/tags") return [{ query: NoteTagsQuery }];
  const { base, id } = splitScopedPath(path);
  if (!base) return [];
  // Battle type pages and the owner's Wishlist pages use their tab's query.
  if (base.startsWith("/battle")) return [{ query: BattlePartiesQuery }];
  if (base.startsWith("/wishlist")) return [{ query: WishlistQuery }];
  switch (base) {
    case "/home":
      return [
        { query: HomeQuery },
        { query: NoteTagsQuery },
        ...(hiddenSections
          ? HOME_TRACKERS.filter(([section]) => !hiddenSections.includes(section))
          : []
        ).map(([, query]) => ({ query, later: true })),
      ];
    case "/accounts":
      return [{ query: DashboardQuery }, { query: NoteTagsQuery }];
    case "/lucky":
      // An account gets a page of its own. For a group's id this one goes unused.
      return [{ query: LuckyChartQuery }, ...(id ? [{ query: LuckyAccountQuery }] : [])];
    case "/outbox":
      return [{ query: TradeFodderQuery }];
    case "/outbox/bulk":
      return [{ query: BulkTradeFodderQuery }];
    case "/unown":
      return [{ query: UnownQuery }];
    case "/medals":
      return [{ query: MedalsQuery }];
    case "/gyms":
      return [{ query: GymsQuery }];
    case "/tools/risingstar":
      return [
        { query: RisingStarQuery },
        { query: RaidBossesQuery },
        // Likewise; for a group's id the API says there's no such account.
        ...(id ? [{ query: RisingStarAccountQuery, variables: { id } }] : []),
      ];
    default:
      return [];
  }
}

/**
 * The queries of the page at `path` (without `?…`), the side nav's first. Home's tracker sections
 * are only included when it's known which are hidden (`hiddenSections`).
 */
export const pageQueries = (path: string, hiddenSections?: readonly HomeSection[]): PageQuery[] => [
  { query: SideNavQuery },
  ...queriesFor(path, hiddenSections),
];

/**
 * One query's answer, or null if it failed or took too long: the page then asks for it itself. As
 * JSON text, because React handles a long text at once but goes through an object value by value,
 * which took longer than the API request it saves.
 */
export type Answer = string | null;

/** A page's data as the server sends it: the answer to each of its `pageQueries`, in order. */
export type PageData = {
  path: string;
  hiddenSections: readonly HomeSection[];
  /** Each arrives as soon as it's ready, after the page itself. */
  answers: Promise<Answer>[];
};
