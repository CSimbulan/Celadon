"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Clover, StickyNote, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LuckyChartQuery, SetLuckyMutation } from "../operations";
import { luckyChartHelp } from "../help/lucky";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { NotesDialog } from "./Notes";
import { NotesName } from "./NotesName";
import { TeamEmblem } from "./TeamChip";
import { AccountCardShell } from "./AccountCardShell";
import { LuckyFriends } from "./LuckyFriends";
import {
  type CardSortable,
  GroupedAccountList,
  groupStripStyle,
  nameWithGroup,
  useGroupInfo,
} from "./Groups";
import { useAccountsOnlySearch } from "./AccountSearch";
import { GroupedRows, TableDragContext, useTableDrag } from "./DraggableRows";
import { useMediaQuery } from "../media";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { Alert, button } from "./ui";
import { useSavedView, ViewToggle } from "./ViewToggle";

const NONE: never[] = [];

/** Table: every account against every other (a list on phones). Cards: each account's friends. */
const VIEWS = ["table", "cards"] as const;

/**
 * The most cells (rows × columns) the wide screens' table draws. It grows with the square of the
 * accounts (300 accounts took over half a minute to draw), so past this wide screens get the
 * phones' one-account-at-a-time list until a search picks fewer rows.
 */
export const LUCKY_TABLE_MAX_CELLS = 60 * 60;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { table: "Table", cards: "Cards" };
/** A card's list is 15rem; plus the shell's padding (0.75rem) and border (2px). */
const LUCKY_CARD_REM = 15.875;

/**
 * How the table's column headers are drawn, chosen per device. Every style keeps the columns a
 * fixed width and cuts long names short with "…" (hovering a header shows its full name):
 * - diagonal: names run up and to the right at 45° over square cells;
 * - horizontal: names read normally, cut shorter, over wider rectangular cells (the default);
 * - vertical: names run straight up, bottom to top, over square cells.
 */
const HEADER_STYLES = ["diagonal", "horizontal", "vertical"] as const;
type HeaderStyle = (typeof HEADER_STYLES)[number];
const HEADER_STYLE_LABELS: Record<HeaderStyle, string> = {
  diagonal: "Diagonal",
  horizontal: "Horizontal",
  vertical: "Vertical",
};
const LABEL = "text-muted text-xs font-semibold";
const HEADERS: Record<
  HeaderStyle,
  { th: string; label: string; luckyTh: string; luckyLabel: string; cell: string }
> = {
  diagonal: {
    th: "h-28 w-11 min-w-11 max-w-11 p-0 align-bottom",
    label: `${LABEL} absolute bottom-2 left-1/2 block w-32 origin-bottom-left -rotate-45 truncate text-left`,
    luckyTh: "relative h-28 min-w-24 p-0 align-bottom",
    luckyLabel: `${LABEL} absolute bottom-2 left-1/2 block w-32 origin-bottom-left -rotate-45 truncate text-left`,
    cell: "size-9",
  },
  horizontal: {
    th: "w-16 min-w-16 max-w-16 px-1 py-2 align-bottom",
    label: `${LABEL} block truncate text-center`,
    luckyTh: "px-3 py-2 align-bottom",
    luckyLabel: `${LABEL} block text-left`,
    cell: "h-8 w-14",
  },
  vertical: {
    th: "h-28 w-11 min-w-11 max-w-11 px-0 py-2 align-bottom",
    label: `${LABEL} mx-auto block max-h-24 rotate-180 truncate [writing-mode:vertical-rl]`,
    luckyTh: "h-28 px-3 py-2 text-left align-bottom",
    luckyLabel: `${LABEL} block max-h-24 rotate-180 truncate [writing-mode:vertical-rl]`,
    cell: "size-9",
  },
};

/** The key of a pair, the same whichever way round: "<id>:<id>" sorted, as the server stores it. */
const pairKey = (a: string, b: string) => [a, b].sort().join(":");

/**
 * The Lucky Chart: which of the owner's accounts are lucky friends with each other. The Table view
 * shows every account against every other on wider screens and one account's friends at a time on
 * phones; both use the same toggle buttons ("Ash and Misty"), pressed when the pair is lucky. The
 * Cards view lists each account's lucky friends, each with a button to remove the pair; Hide
 * duplicates lists a pair only on the first of its two cards. With `scopeId`
 * (/lucky/<id>, from the side nav) a group's accounts are the rows (every account stays a
 * column), and an account gets its own page instead (`LuckyFriends`).
 */
export function LuckyChart({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(LuckyChartQuery);
  const [setLucky] = useMutation(SetLuckyMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [headerStyle, setHeaderStyle] = useSavedView(
    "celadon.luckyHeaders",
    HEADER_STYLES,
    "horizontal",
  );
  const headers = HEADERS[headerStyle];
  const [view, setView] = useSavedView("celadon.luckyView", VIEWS, "table");
  const [hideDuplicates, setHideDuplicates] = useState(false);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const lucky = useMemo(
    () => new Set((me?.luckyPairs ?? []).map((p) => pairKey(p.accountIds[0]!, p.accountIds[1]!))),
    [me?.luckyPairs],
  );
  const isLucky = (a: string, b: string) => lucky.has(pairKey(a, b));
  // Each account's number of lucky friends among its accounts, counted once.
  const luckyCounts = useMemo(() => {
    const ids = new Set((me?.accounts ?? []).map((a) => a.id));
    const counts = new Map<string, number>();
    for (const [a, b] of (me?.luckyPairs ?? []).map((p) => p.accountIds)) {
      if (!a || !b || a === b || !ids.has(a) || !ids.has(b)) continue;
      counts.set(a, (counts.get(a) ?? 0) + 1);
      counts.set(b, (counts.get(b) ?? 0) + 1);
    }
    return counts;
  }, [me?.accounts, me?.luckyPairs]);
  const countFor = (id: string) => luckyCounts.get(id) ?? 0;
  const bulk = useBulkFilter("lucky", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const scopedIds = useMemo(() => new Set(pageScope.shown.map((a) => a.id)), [pageScope.shown]);
  // The columns: the page's accounts, plus picked bulk ones (rows that are hidden bulk accounts).
  const columnAccounts = useMemo(
    () =>
      pageScope.scoped
        ? [...bulk.shown, ...pageScope.shown.filter((a) => !bulk.shown.includes(a))]
        : bulk.shown,
    [pageScope.scoped, pageScope.shown, bulk.shown],
  );
  const { sorted, sort, sortBy } = usePageSort(columnAccounts, {
    page: "lucky",
    ownLabel: "Lucky Order",
    ownByDefault: false,
    extraLabel: "Lucky Friends",
    extraOf: (a) => countFor(a.id),
    groupInfo,
  });
  const search = useAccountsOnlySearch({
    accounts: pageScope.shown,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    placeholder: "Account, group, team, friend code or referral code",
  });
  // The search picks rows; every account stays a column, to see who each row is lucky with.
  const rows = pageScope.scoped ? sorted.filter((a) => scopedIds.has(a.id)) : sorted;
  const drag = useTableDrag(rows.filter(search.matches), {
    disabled: search.filtering || pageScope.single,
    groups: groupInfo,
    tab: "LUCKY",
    ownOrder: sort.key === "own",
    onUseOwnOrder: () => sortBy.onChange({ key: "own", dir: "asc" }),
    onProblem: setProblem,
  });
  const accounts = drag.settled;
  // Cards: each account's lucky friends, in the columns' order. Hiding duplicates, a pair is
  // listed only on whichever of its two cards comes first; cards left with none are hidden.
  const cardAccounts = rows.filter(search.matches);
  const cardIndex = new Map(cardAccounts.map((a, i) => [a.id, i]));
  const friendsOf = (account: { id: string }) =>
    sorted.filter(
      (o) =>
        o.id !== account.id &&
        isLucky(account.id, o.id) &&
        !(hideDuplicates && (cardIndex.get(o.id) ?? Infinity) < cardIndex.get(account.id)!),
    );
  const cards = hideDuplicates ? cardAccounts.filter((a) => friendsOf(a).length > 0) : cardAccounts;
  const columns = search.filtering || pageScope.scoped ? sorted : accounts;
  // Filtered from the side nav: the pairs the picked accounts are in.
  const pairCount = pageScope.scoped
    ? (me?.luckyPairs ?? []).filter((p) => p.accountIds.some((id) => scopedIds.has(id))).length
    : lucky.size;
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0];
  // Only the layout in use is drawn: the table on wide screens while it isn't too big, else one
  // account at a time.
  const wide = useMediaQuery("(min-width: 768px)");
  const tableTooBig = accounts.length * columns.length > LUCKY_TABLE_MAX_CELLS;
  const showTable = wide && !tableTooBig;
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;

  function toggle(a: { id: string; name: string }, b: { id: string; name: string }) {
    if (!me) return;
    const next = !isLucky(a.id, b.id);
    const key = pairKey(a.id, b.id);
    const pairs = next
      ? [
          ...me.luckyPairs,
          { __typename: "LuckyPair" as const, id: key, accountIds: key.split(":") },
        ]
      : me.luckyPairs.filter((p) => pairKey(p.accountIds[0]!, p.accountIds[1]!) !== key);
    setProblem(null);
    setLucky({
      variables: { accountId: a.id, otherAccountId: b.id, lucky: next },
      optimisticResponse: { setLucky: { __typename: "User", id: me.id, luckyPairs: pairs } },
    }).catch((err: Error) => setProblem(`Couldn't save ${a.name} and ${b.name}: ${err.message}`));
  }

  // Plain helpers that return elements (not components), so React keeps the same elements.
  const toggleButton = ({
    a,
    b,
    className,
    children,
  }: {
    a: { id: string; name: string };
    b: { id: string; name: string };
    className: string;
    children?: React.ReactNode;
  }) => {
    const on = isLucky(a.id, b.id);
    return (
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${a.name} and ${b.name}`}
        title={on ? `${a.name} and ${b.name} are lucky friends` : `${a.name} and ${b.name}`}
        onClick={() => toggle(a, b)}
        className={
          className +
          (on
            ? " border-gold bg-gold text-on-gold"
            : " border-border text-muted hover:border-gold hover:text-gold-text")
        }
      >
        <Clover size={16} aria-hidden className={on ? "" : "opacity-40"} />
        {children}
      </button>
    );
  };

  const notesButton = ({
    account,
  }: {
    account: { id: string; name: string; notes: { tab: string; done: boolean }[] };
  }) => {
    const open = account.notes.filter((n) => n.tab === "LUCKY" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Lucky notes for ${account.name}${open ? ` (${open} open)` : ""}`}
        className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
      >
        <StickyNote size={15} aria-hidden />
        {open > 0 && <span className="text-foreground text-xs font-semibold">{open}</span>}
      </button>
    );
  };

  const luckyCard = (account: (typeof cards)[number], sortable: CardSortable) => {
    const friends = friendsOf(account);
    const openNotes = account.notes.filter((n) => n.tab === "LUCKY" && !n.done).length;
    return (
      <AccountCardShell
        key={account.id}
        account={account}
        sortable={sortable}
        actions={
          <>
            <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums">
              <Clover size={15} aria-hidden />
              <span className="sr-only">Lucky friends: </span>
              {countFor(account.id)}
            </span>
            {openNotes > 0 && (
              <span
                title="Open Lucky Notes"
                className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums"
              >
                <StickyNote size={15} aria-hidden />
                <span className="sr-only">Open Lucky notes: </span>
                {openNotes}
              </span>
            )}
          </>
        }
      >
        <div className="w-60 max-w-[calc(100vw-2.5rem)]">
          {friends.length === 0 ? (
            <p className="text-muted p-3 text-center text-sm">No lucky friends yet.</p>
          ) : (
            <ul
              className="divide-border flex flex-col divide-y"
              aria-label={`${account.name}'s lucky friends`}
            >
              {friends.map((friend) => (
                <li key={friend.id} className="flex items-center gap-2 py-1 pr-0.5 pl-1.5">
                  <TeamEmblem team={friend.team} outline="white" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{friend.name}</span>
                  <button
                    type="button"
                    onClick={() => toggle(account, friend)}
                    aria-label={`Remove ${account.name} and ${friend.name} as lucky friends`}
                    title="Remove Lucky Pair"
                    className="text-muted hover:text-danger-text hover:bg-highlight grid size-8 shrink-0 place-items-center rounded-md"
                  >
                    <X size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </AccountCardShell>
    );
  };

  // Filtered to one account: that account's own page, with its lucky friends' Wishlists.
  if (scopeId && pageScope.single) return <LuckyFriends accountId={scopeId} />;

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={luckyChartHelp}>
        <h1 className="text-2xl font-bold tracking-tight">Lucky Chart</h1>
        <p className="text-muted mt-1 text-sm">
          {view === "cards"
            ? "Each account's lucky friends. × removes a pair; switch to Table to add one."
            : "Tap a pair to mark them lucky friends. Tap again once you've made the lucky trade."}
        </p>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the chart: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the chart" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && sorted.length < 2 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add at least two accounts</p>
          <p className="text-muted max-w-sm text-sm">
            The Lucky Chart compares your accounts with each other.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            {!pageScope.single && <SortBy {...sortBy} />}
            {!pageScope.scoped && bulk.toggle}
            <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
            {/* Only the wider screens' table has column headers. */}
            <div
              className={
                "hidden items-center gap-2 text-sm font-medium " +
                (view === "table" && showTable ? "md:flex" : "")
              }
            >
              <span id="lucky-headers-label">Headers</span>
              <ViewToggle
                views={HEADER_STYLES}
                labels={HEADER_STYLE_LABELS}
                value={headerStyle}
                onChange={setHeaderStyle}
                labelledBy="lucky-headers-label"
              />
            </div>
          </div>
          <p className="text-sm" role="status">
            <span className="font-semibold">{pairCount}</span>{" "}
            {pairCount === 1 ? "lucky pair" : "lucky pairs"}
          </p>

          {accounts.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search.
            </p>
          )}

          {view === "cards" ? (
            <>
              <label className="flex w-fit items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={hideDuplicates}
                  onChange={(e) => setHideDuplicates(e.target.checked)}
                  className="accent-celadon-blue size-4"
                />
                Hide duplicates
              </label>
              {cardAccounts.length > 0 && cards.length === 0 ? (
                <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
                  No lucky pairs yet.
                </p>
              ) : (
                <GroupedAccountList
                  accounts={cards}
                  groups={groupInfo}
                  tab="LUCKY"
                  layout="grid"
                  ownOrder={sort.key === "own"}
                  onUseOwnOrder={() => sortBy.onChange({ key: "own", dir: "asc" })}
                  // Hiding duplicates leaves some cards out, so their places can't be dragged to.
                  disabled={search.filtering || pageScope.single || hideDuplicates}
                  onProblem={setProblem}
                  label="Accounts"
                  cardRem={LUCKY_CARD_REM}
                  renderCard={(account, sortable) => luckyCard(account, sortable)}
                />
              )}
            </>
          ) : (
            <>
              {wide && tableTooBig && accounts.length > 0 && (
                <p className="text-muted text-sm">
                  Too many accounts to show in a table at once, so they&apos;re shown one at a time.
                  Search for fewer accounts to see the table.
                </p>
              )}
              {/* Wider screens: every account against every other. */}
              {showTable && accounts.length > 0 && (
                <div className="border-border bg-surface relative w-fit max-w-full overflow-x-auto rounded-xl border">
                  <TableDragContext drag={drag}>
                    <table className="border-collapse text-sm">
                      <thead>
                        <tr>
                          <th className="bg-surface sticky left-0 z-[1]" />
                          {columns.map((col) => (
                            <th
                              key={col.id}
                              scope="col"
                              className={`group relative ${headers.th}`}
                              style={groupStripStyle(infoOf(col), "top")}
                            >
                              <span className={headers.label}>{col.name}</span>
                              {/* The full name, shown straight away on hover (screen readers already
                            get it from the label, which is only cut short visually). */}
                              <span
                                aria-hidden
                                className="bg-surface border-border text-foreground pointer-events-none absolute bottom-1 left-1/2 z-10 hidden w-max -translate-x-1/2 rounded-md border px-2 py-1 text-xs font-semibold shadow-md group-hover:block"
                              >
                                {nameWithGroup(col.name, infoOf(col))}
                              </span>
                            </th>
                          ))}
                          <th scope="col" className={headers.luckyTh}>
                            <span className={headers.luckyLabel}>Lucky</span>
                          </th>
                        </tr>
                      </thead>
                      <GroupedRows
                        drag={drag}
                        colSpan={columns.length + 2}
                        renderRow={(row, sortable) => (
                          <tr
                            ref={sortable.setNode}
                            style={sortable.style}
                            className="border-border border-t"
                          >
                            <th
                              scope="row"
                              style={groupStripStyle(infoOf(row))}
                              className={`${sortable.cellBg} sticky left-0 z-[1] px-3 py-1.5 text-left font-medium whitespace-nowrap`}
                            >
                              <span className="flex items-center gap-2">
                                {sortable.grip}
                                <TeamEmblem team={row.team} outline="white" />
                                <span className="flex max-w-44 min-w-0">
                                  <NotesName
                                    name={row.name}
                                    open={
                                      row.notes.filter((n) => n.tab === "LUCKY" && !n.done).length
                                    }
                                    label="Lucky"
                                    onOpen={() => setNotesFor(row.id)}
                                  />
                                </span>
                              </span>
                            </th>
                            {columns.map((col) => (
                              <td key={col.id} className="px-1 py-1.5 text-center">
                                {col.id === row.id ? (
                                  <span aria-hidden className="text-muted">
                                    —
                                  </span>
                                ) : (
                                  toggleButton({
                                    a: row,
                                    b: col,
                                    className: `grid ${headers.cell} place-items-center rounded-lg border transition-colors`,
                                  })
                                )}
                              </td>
                            ))}
                            <td className="px-3 text-left tabular-nums">{countFor(row.id)}</td>
                          </tr>
                        )}
                      />
                    </table>
                  </TableDragContext>
                </div>
              )}

              {/* Phones, and too many accounts for the table: one account's friends at a time. */}
              {!showTable && selected && (
                <div className="flex max-w-xl flex-col gap-3">
                  <div className="flex items-end gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <label htmlFor="lucky-account" className="text-sm font-medium">
                        Account
                      </label>
                      <select
                        id="lucky-account"
                        value={selected.id}
                        onChange={(e) => setSelectedId(e.target.value)}
                        className="border-border bg-surface w-full min-w-0 rounded-lg border px-3 py-2.5 text-base"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {nameWithGroup(a.name, infoOf(a))} ({countFor(a.id)} lucky)
                          </option>
                        ))}
                      </select>
                    </div>
                    {notesButton({ account: selected })}
                  </div>
                  <ul className="border-border bg-surface divide-border divide-y rounded-xl border">
                    {columns
                      .filter((other) => other.id !== selected.id)
                      .map((other) => (
                        <li key={other.id} className="flex items-center gap-3 px-3 py-2">
                          <TeamEmblem team={other.team} outline="white" />
                          <span className="min-w-0 flex-1 truncate">{other.name}</span>
                          {toggleButton({
                            a: selected,
                            b: other,
                            className:
                              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                            children: isLucky(selected.id, other.id) ? "Lucky" : "Not lucky",
                          })}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </>
      ) : null}

      <NotesDialog account={notesAccount} tab="LUCKY" onClose={() => setNotesFor(null)} />
    </div>
  );
}
