"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { ArrowLeft, StickyNote, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { LuckyAccountQuery as LuckyAccountData } from "@/gql/graphql";
import { stillNeeded, WISHLIST_FLAGS, WISH_LABELS, WISH_STATES } from "@/lib/wishlist";
import { LuckyAccountQuery, SetLuckyMutation } from "../operations";
import { luckyPairsHelp } from "../help/lucky";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { AccountCardShell, headerButtonClass } from "./AccountCardShell";
import { useAccountSearch } from "./AccountSearch";
import { GroupedAccountList, useGroupInfo } from "./Groups";
import { toView } from "./OwnedPokemon";
import { PokemonAvatar } from "./PokemonBadges";
import { ACCOUNT_CARD_REM } from "./PokemonTile";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";
import { useSavedView, ViewToggle } from "./ViewToggle";
import { BoxSample, neededText, slotsFor, useWishBoxes } from "./WishBoxes";
import { columnName, type WishlistColumn } from "./WishlistColumnsDialog";

type Account = LuckyAccountData["me"]["accounts"][number];

/** List: a row per lucky friend, like the Outbox. Cards: a card per lucky friend. */
const VIEWS = ["list", "cards"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { list: "List", cards: "Cards" };

const NONE: never[] = [];

/** A Pokémon tile's width (rem), and the least space between tiles (rem). */
const TILE_REM = 6.75;
const MIN_GAP_REM = 0.375;

/**
 * The Pokémon tiles: as many columns as fit, with the row's spare room shared evenly between and
 * around them, and the same space between rows and above and below them. The space depends on
 * the width, so it's measured (until then, a plain grid with the least space).
 */
function TileGrid({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState<{ columns: number; gap: number } | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const tile = TILE_REM * rem;
      const minGap = MIN_GAP_REM * rem;
      const width = node.clientWidth;
      // n tiles and n + 1 gaps (one at each side) fill the width: width = n·tile + (n + 1)·gap.
      const columns = Math.max(1, Math.floor((width - minGap) / (tile + minGap)));
      const gap = Math.max(minGap, (width - columns * tile) / (columns + 1));
      setLayout((old) =>
        old && old.columns === columns && Math.abs(old.gap - gap) < 0.5 ? old : { columns, gap },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <ul
      ref={ref}
      aria-label={label}
      className={`grid grid-cols-[repeat(auto-fill,6.75rem)] gap-1.5 p-1.5 ${className}`}
      style={
        layout
          ? {
              gridTemplateColumns: `repeat(${layout.columns}, ${TILE_REM}rem)`,
              gap: layout.gap,
              padding: layout.gap,
            }
          : undefined
      }
    >
      {children}
    </ul>
  );
}

/** The key of a pair, the same whichever way round: "<id>:<id>" sorted, as the server stores it. */
const pairKey = (a: string, b: string) => [a, b].sort().join(":");

/**
 * One account's Lucky page (/lucky/<account id>, from the side nav): what it still needs from its
 * Wishlist, then each of its lucky friends with what they still need, as rows (List) or cards
 * (Cards). Each Pokémon has the Wishlist's boxes, so a trade can be ticked off here. A friend's
 * name opens their own page; × unmarks the pair. The search picks friends (account, group and
 * team chips) and Pokémon (tag and text chips) in both the account's row and its friends'.
 */
export function LuckyFriends({ accountId }: { accountId: string }) {
  const { data, loading, error } = useQuery(LuckyAccountQuery);
  const [setLucky] = useMutation(SetLuckyMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [view, setView] = useSavedView("celadon.luckyFriendsView", VIEWS, "list");
  const boxes = useWishBoxes(setProblem);

  const me = data?.me;
  const columns: WishlistColumn[] = useMemo(
    () =>
      (me?.wishlistColumns ?? []).map((c) => ({
        id: c.id,
        count: c.count,
        pokemon: toView(c.pokemon),
      })),
    [me?.wishlistColumns],
  );
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const pageScope = usePageScope({
    scopeId: accountId,
    all: me?.accounts,
    unscoped: NONE,
    groups: me?.groups,
    groupInfo,
  });
  const account = me?.accounts.find((a) => a.id === accountId);
  const lucky = new Set(
    (me?.luckyPairs ?? []).map((p) => pairKey(p.accountIds[0]!, p.accountIds[1]!)),
  );
  const isLucky = (a: string, b: string) => lucky.has(pairKey(a, b));
  const countFor = (id: string) =>
    (me?.accounts ?? []).filter((o) => o.id !== id && isLucky(id, o.id)).length;
  const friends = useMemo(
    () => (me?.accounts ?? []).filter((o) => o.id !== accountId && isLucky(accountId, o.id)),
    // `isLucky` reads the pairs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me?.accounts, me?.luckyPairs, accountId],
  );
  const { sorted, sortBy } = usePageSort(friends, {
    page: "lucky",
    ownLabel: "Lucky Order",
    ownByDefault: false,
    extraLabel: "Lucky Friends",
    extraOf: (a) => countFor(a.id),
    groupInfo,
  });
  const search = useAccountSearch({
    accounts: sorted,
    groups: me?.groups ?? NONE,
    groupInfo,
    flags: WISHLIST_FLAGS,
    placeholder: "Account, group, team, Pokémon, tag or dex number",
  });

  /** The columns an account still needs, that the Pokémon chips find. */
  const neededColumns = (a: Account) =>
    columns.filter(
      (c) =>
        stillNeeded(slotsFor(a, c)) > 0 &&
        (!search.searchesPokemon || search.matchesPokemon(a, c.pokemon)),
    );
  const neededCount = (a: Account) =>
    neededColumns(a).reduce((sum, c) => sum + stillNeeded(slotsFor(a, c)), 0);
  // Friends the account chips pass, with a Pokémon the Pokémon chips find (picked ones always show).
  const shownFriends = sorted.filter(
    (a) =>
      search.matchesAccount(a) &&
      (!search.searchesPokemon || search.pickedAccounts.has(a.id) || neededColumns(a).length > 0),
  );

  function unmark(friend: Account) {
    if (!me || !account) return;
    const key = pairKey(account.id, friend.id);
    setProblem(null);
    setLucky({
      variables: { accountId: account.id, otherAccountId: friend.id, lucky: false },
      optimisticResponse: {
        setLucky: {
          __typename: "User",
          id: me.id,
          luckyPairs: me.luckyPairs.filter(
            (p) => pairKey(p.accountIds[0]!, p.accountIds[1]!) !== key,
          ),
        },
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't save ${account.name} and ${friend.name}: ${err.message}`),
    );
  }

  /** One Pokémon still needed: its picture and name over its boxes. */
  const tile = (a: Account, c: WishlistColumn) => (
    <li
      key={c.id}
      title={`${columnName(c)}: ${neededText(slotsFor(a, c))}`}
      className="border-border bg-background/40 flex w-[6.75rem] flex-col items-center gap-1 rounded-lg border px-1 pt-1 pb-1.5 text-center"
    >
      {c.pokemon.pokemon && (
        <PokemonAvatar pokemon={c.pokemon.pokemon} size={48} shiny={c.pokemon.shiny} />
      )}
      <span className="w-full truncate text-xs leading-tight font-semibold">{columnName(c)}</span>
      {/* Exactly three 28px boxes across (3 × 28px + 2 × 4px gaps), then the next row. */}
      <span className="flex w-[5.75rem] flex-wrap justify-center gap-1">
        {boxes(a, c, { small: true })}
      </span>
    </li>
  );

  /** What an account still needs, as tiles, or a line saying there's nothing. */
  const wishlist = (a: Account, className?: string) => {
    const needed = neededColumns(a);
    return needed.length === 0 ? (
      <p className="text-muted p-3 text-sm">
        {search.searchesPokemon ? "Nothing matches." : "Nothing needed."}
      </p>
    ) : (
      <TileGrid label={`${a.name}'s Wishlist`} className={className}>
        {needed.map((c) => tile(a, c))}
      </TileGrid>
    );
  };

  const openNotes = (a: Account) => a.notes.filter((n) => n.tab === "LUCKY" && !n.done).length;
  /** A friend's counts (still needed, open Lucky notes) and the × that unmarks the pair. */
  const friendActions = (friend: Account, buttonClass: string, short: boolean) => (
    <>
      <span className="inline-flex items-center gap-1 text-sm tabular-nums">
        {short ? (
          <>
            <span className="sr-only">Pokémon needed: </span>
            <span className="font-semibold">{neededCount(friend)}</span>
          </>
        ) : (
          `${neededCount(friend)} needed`
        )}
      </span>
      {openNotes(friend) > 0 && (
        <span
          title="Open Lucky Notes"
          className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums"
        >
          <StickyNote size={15} aria-hidden />
          <span className="sr-only">Open Lucky notes: </span>
          {openNotes(friend)}
        </span>
      )}
      <button
        type="button"
        onClick={() => unmark(friend)}
        aria-label={`Remove ${account?.name} and ${friend.name} as lucky friends`}
        title="Remove Lucky Pair"
        className={buttonClass}
      >
        <X size={16} aria-hidden />
      </button>
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={luckyPairsHelp}>
        <div className="flex flex-col items-start gap-2">
          <Link
            href="/lucky"
            className="border-blue-text text-blue-text hover:bg-celadon-blue/20 focus-visible:outline-blue-text inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ArrowLeft size={14} aria-hidden />
            Lucky Chart
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">
            {account ? `${account.name}'s Lucky Pairs` : "Lucky Pairs"}
          </h1>
          <p className="text-muted -mt-1 text-sm">
            What {account?.name ?? "this account"} and its lucky friends still need. Click a box to
            change it.
          </p>
        </div>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the chart: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the chart" />
      ) : me && (pageScope.missing || !account) ? (
        // A deleted account: the bar says so.
        pageScope.bar
      ) : me && account ? (
        <>
          {columns.length > 0 && search.box}

          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Legend">
            {WISH_STATES.map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <BoxSample state={s} />
                {WISH_LABELS[s]}
              </li>
            ))}
          </ul>

          {columns.length === 0 ? (
            <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
              <p className="font-medium">No Wishlist columns yet</p>
              <p className="text-muted max-w-sm text-sm">
                Add the Pokémon your accounts should have on the Wishlist page.
              </p>
              <Link href="/wishlist" className={button.save}>
                Go to Wishlist
              </Link>
            </div>
          ) : (
            <>
              <section
                aria-label={`${account.name}'s Wishlist`}
                className="border-border bg-surface flex flex-col rounded-xl border sm:flex-row"
              >
                <div className="border-border flex shrink-0 flex-col justify-center gap-1 border-b px-3 py-2 sm:w-44 sm:border-r sm:border-b-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <TeamEmblem team={account.team} outline="white" />
                    <h2 className="min-w-0 truncate font-semibold">{account.name}</h2>
                  </div>
                  <span className="text-muted text-sm tabular-nums">
                    {neededCount(account)} needed
                  </span>
                </div>
                {wishlist(account, "min-w-0 flex-1")}
              </section>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <h2 className="text-lg font-semibold">Lucky Friends</h2>
                <SortBy {...sortBy} />
                <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
              </div>

              {friends.length === 0 ? (
                <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
                  <p className="font-medium">No lucky friends yet</p>
                  <p className="text-muted max-w-sm text-sm">
                    Mark {account.name}&apos;s lucky friends in the Lucky Chart.
                  </p>
                  <Link href="/lucky" className={button.save}>
                    Go to Lucky Chart
                  </Link>
                </div>
              ) : shownFriends.length === 0 ? (
                <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
                  Nothing matches. Try another search.
                </p>
              ) : view === "list" ? (
                <GroupedAccountList
                  accounts={shownFriends}
                  groups={groupInfo}
                  tab="LUCKY"
                  layout="stack"
                  // Only some accounts are here, so their places can't be dragged to.
                  disabled
                  onProblem={setProblem}
                  label="Lucky friends"
                  renderCard={(friend, { setNode, style }) => (
                    <li key={friend.id} ref={setNode} style={style}>
                      <section
                        aria-label={friend.name}
                        className="border-border bg-surface flex flex-col rounded-xl border sm:flex-row"
                      >
                        <div className="border-border flex shrink-0 flex-col justify-center gap-1 border-b px-3 py-2 sm:w-44 sm:border-r sm:border-b-0">
                          <div className="flex min-w-0 items-center gap-2">
                            <TeamEmblem team={friend.team} outline="white" />
                            <h3 className="min-w-0 truncate font-semibold">
                              <Link href={`/lucky/${friend.id}`} className="hover:underline">
                                {friend.name}
                              </Link>
                            </h3>
                          </div>
                          <div className="text-muted flex items-center justify-between gap-2">
                            {friendActions(
                              friend,
                              "hover:text-danger-text hover:bg-highlight ml-auto grid size-8 shrink-0 place-items-center rounded-md",
                              false,
                            )}
                          </div>
                        </div>
                        {wishlist(friend, "min-w-0 flex-1")}
                      </section>
                    </li>
                  )}
                />
              ) : (
                <GroupedAccountList
                  accounts={shownFriends}
                  groups={groupInfo}
                  tab="LUCKY"
                  layout="grid"
                  cardRem={ACCOUNT_CARD_REM}
                  disabled
                  onProblem={setProblem}
                  label="Lucky friends"
                  renderCard={(friend, sortable) => (
                    <AccountCardShell
                      key={friend.id}
                      account={friend}
                      href={`/lucky/${friend.id}`}
                      sortable={sortable}
                      actions={friendActions(friend, headerButtonClass, true)}
                    >
                      {/* Over the card's own padding (p-1.5), so the space at the card's edges is
                          the tiles' own, the same as between them. Still 22.25rem across. */}
                      <div className="-m-1.5 w-[23rem] max-w-[calc(100vw-1.75rem)]">
                        {wishlist(friend)}
                      </div>
                    </AccountCardShell>
                  )}
                />
              )}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
