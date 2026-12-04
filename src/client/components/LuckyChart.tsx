"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Clover, StickyNote } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LuckyChartQuery, SetLuckyMutation } from "../operations";
import { NotesDialog } from "./Notes";
import { TeamEmblem } from "./TeamChip";
import { groupStripStyle, nameWithGroup, useGroupInfo } from "./Groups";
import { useAccountsOnlySearch } from "./AccountSearch";
import { GroupedRows, TableDragContext, useTableDrag } from "./DraggableRows";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { Alert, button } from "./ui";

const NONE: never[] = [];

/** The key of a pair, the same whichever way round: "<id>:<id>" sorted, as the server stores it. */
/** Column headers: a fixed-width column with its name running up and to the right at 45°,
 *  cut short with "…" when it's long (the full name is in the tooltip). */
const DIAGONAL_TH = "relative h-28 w-11 min-w-11 max-w-11 p-0 align-bottom";
const DIAGONAL_LABEL =
  "text-muted absolute bottom-2 left-1/2 block w-32 origin-bottom-left -rotate-45 truncate text-left text-xs font-semibold";

const pairKey = (a: string, b: string) => [a, b].sort().join(":");

/**
 * The Lucky Chart: which of the owner's accounts are lucky friends with each other. Wider screens
 * show every account against every other; phones show one account's friends at a time. Both use
 * the same toggle buttons ("Ash and Misty"), pressed when the pair is lucky. With `scopeId`
 * (/lucky/<id>, from the side nav) the rows are that account or group's; every account stays a
 * column.
 */
export function LuckyChart({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(LuckyChartQuery);
  const [setLucky] = useMutation(SetLuckyMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const lucky = new Set(
    (me?.luckyPairs ?? []).map((p) => pairKey(p.accountIds[0]!, p.accountIds[1]!)),
  );
  const isLucky = (a: string, b: string) => lucky.has(pairKey(a, b));
  const countFor = (id: string) =>
    (me?.accounts ?? []).filter((o) => o.id !== id && isLucky(id, o.id)).length;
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
  const columns = search.filtering || pageScope.scoped ? sorted : accounts;
  // Filtered from the side nav: the pairs the picked accounts are in.
  const pairCount = pageScope.scoped
    ? (me?.luckyPairs ?? []).filter((p) => p.accountIds.some((id) => scopedIds.has(id))).length
    : lucky.size;
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0];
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

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Lucky Chart</h1>
        <p className="text-muted mt-1 text-sm">
          Tap a pair to mark them lucky friends. Tap again once you&apos;ve made the lucky trade.
        </p>
      </div>

      {error && <Alert tone="error">Couldn&apos;t load the chart: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the chart…
        </div>
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && sorted.length < 2 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add at least two accounts</p>
          <p className="text-muted max-w-sm text-sm">
            The Lucky Chart compares your accounts with each other.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}
          {!pageScope.single && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <SortBy {...sortBy} />
              {!pageScope.scoped && bulk.toggle}
            </div>
          )}
          <p className="text-sm" role="status">
            <span className="font-semibold">{pairCount}</span>{" "}
            {pairCount === 1 ? "lucky pair" : "lucky pairs"}
          </p>

          {accounts.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search.
            </p>
          )}

          {/* Wider screens: every account against every other. */}
          <div
            className={
              "border-border bg-surface hidden overflow-x-auto rounded-xl border " +
              (accounts.length ? "md:block" : "")
            }
          >
            <TableDragContext drag={drag}>
              <table className="border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="bg-surface sticky left-0 z-[1]" />
                    {columns.map((col) => (
                      <th
                        key={col.id}
                        scope="col"
                        className={DIAGONAL_TH}
                        style={groupStripStyle(infoOf(col), "top")}
                        title={infoOf(col) ? `${col.name} (${infoOf(col)!.group.name})` : col.name}
                      >
                        <span className={DIAGONAL_LABEL}>{col.name}</span>
                      </th>
                    ))}
                    <th scope="col" className="relative h-28 min-w-24 p-0 align-bottom">
                      <span className={DIAGONAL_LABEL}>Lucky</span>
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
                          <TeamEmblem team={row.team} />
                          <span className="max-w-40 truncate">{row.name}</span>
                          {notesButton({ account: row })}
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
                              className:
                                "grid size-9 place-items-center rounded-lg border transition-colors",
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

          {/* Phones: one account's friends at a time. */}
          {selected && (
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-end gap-2">
                <div className="flex flex-1 flex-col gap-1">
                  <label htmlFor="lucky-account" className="text-sm font-medium">
                    Account
                  </label>
                  <select
                    id="lucky-account"
                    value={selected.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="border-border bg-surface rounded-lg border px-3 py-2.5 text-base"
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
                      <TeamEmblem team={other.team} />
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
      ) : null}

      <NotesDialog account={notesAccount} tab="LUCKY" onClose={() => setNotesFor(null)} />
    </div>
  );
}
