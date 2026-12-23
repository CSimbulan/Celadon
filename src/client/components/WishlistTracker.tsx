"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { ArrowDown, ArrowUp, Settings2, StickyNote } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { WishlistQuery as WishlistData } from "@/gql/graphql";
import {
  COLUMN_SORT_KEYS,
  COLUMN_SORT_LABELS,
  COLUMN_SORTS,
  columnSortKey,
  sortColumns,
  startColumnSort,
  stillNeeded,
  WISHLIST_FLAGS,
  WISH_LABELS,
  WISH_STATES,
  type ColumnSort,
  type ColumnSortKey,
} from "@/lib/wishlist";
import { ReorderWishlistColumnsMutation, WishlistQuery } from "../operations";
import {
  columnName,
  columnsOnPage,
  columnText,
  hasItem,
  tagChip,
  toColumn,
  type WishlistColumn,
} from "../wishlist-columns";
import { wishlistHelp } from "../help/wishlist";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { AccountCardShell, headerButtonClass } from "./AccountCardShell";
import { useAccountSearch } from "./AccountSearch";
import { GroupedRows, TableDragContext, TABLE_NAME_WIDTH, useTableDrag } from "./DraggableRows";
import {
  GroupedAccountList,
  GroupFilterBar,
  groupStripStyle,
  isGroupFilterOn,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
} from "./Groups";
import { NotesDialog } from "./Notes";
import { NotesName } from "./NotesName";
import { PokemonAvatar } from "./PokemonBadges";
import { ACCOUNT_CARD_REM } from "./PokemonTile";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";
import { CORNER_DIVIDER, HEADER_COLUMN_LINE, HEADER_DIVIDER, useFitHeight } from "./TableBox";
import { useSavedView, ViewToggle } from "./ViewToggle";
import { BoxSample, neededText, slotsFor, useWishBoxes } from "./WishBoxes";
import { WishlistColumnsDialog } from "./WishlistColumnsDialog";
import { ColumnHeader, ColumnHeaderDrag, useColumnDrag } from "./WishlistColumnDrag";
import { WishlistPageDialog, WishlistPageMenu, wishlistPageHref } from "./WishlistPages";

type Account = WishlistData["me"]["accounts"][number];

/** List: accounts against columns. Cards: a card per account, like /battle/fire. */
const VIEWS = ["list", "cards"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { list: "List", cards: "Cards" };

const NONE: never[] = [];

/**
 * The Wishlist: what each account still needs. The owner picks the columns (Edit Columns); each
 * account has `count` boxes per column, and a click on one moves it through Needs, Has, Replace
 * and Not Needed. Shown as a table (accounts against columns) or as account cards listing what
 * each one still needs; rows and cards drag to reorder, and so do the table's columns (by the
 * grip above each). Sort Pokémon By orders the columns. The search picks rows (account, group and
 * team chips) and columns (tag, column tag and text chips) apart: Ash and "mewtwo" show Ash's
 * Mewtwo boxes.
 * With `pageId` (/wishlist/pages/<id>) it shows one of the owner's pages: the columns its filter
 * picks, in its own order. With `scopeId` (…/<id>, from the side nav) the rows are that account
 * or group's.
 */
export function WishlistTracker({ scopeId, pageId }: { scopeId?: string; pageId?: string } = {}) {
  const router = useRouter();
  const { data, loading, error } = useQuery(WishlistQuery);
  const [reorder] = useMutation(ReorderWishlistColumnsMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // The page dialog: "new", "edit" (the page you're on) or closed.
  const [pageDialog, setPageDialog] = useState<"new" | "edit" | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [groupFilter, setGroupFilter] = useState(NO_GROUP_FILTER);
  const [view, setView] = useSavedView("celadon.wishlistView", VIEWS, "list");
  const [columnSort, setColumnSort] = useSavedView<ColumnSort>(
    "celadon.wishlistColumnSort",
    COLUMN_SORTS,
    "own",
  );

  const me = data?.me;
  const tags = me?.wishlistTags ?? NONE;
  const pages = me?.wishlistPages ?? NONE;
  const page = (pageId && pages.find((p) => p.id === pageId)) || null;
  const pageMissing = !!pageId && !!me && !page;
  const allColumns: WishlistColumn[] = useMemo(
    () => (me?.wishlistColumns ?? []).map(toColumn),
    [me?.wishlistColumns],
  );
  /** This page's columns in its own order (every column, in the main order, off the pages). */
  const columns = columnsOnPage(page, allColumns, tags);

  const neededOf = (account: Account) =>
    columns.reduce((sum, c) => sum + stillNeeded(slotsFor(account, c)), 0);

  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("wishlist", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const { sorted, sort, sortBy } = usePageSort(pageScope.shown, {
    page: "wishlist",
    ownLabel: "Wishlist Order",
    extraLabel: "Pokémon Needed",
    extraOf: neededOf,
    groupInfo,
  });
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const search = useAccountSearch({
    accounts: sorted,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    flags: WISHLIST_FLAGS,
    items: tags.map(tagChip),
    placeholder: "Account, group, team, Pokémon, tag or dex number",
  });
  const columnMatches = (account: Account, column: WishlistColumn) =>
    search.matchesPokemon(account, column.pokemon, columnText(column, tags), (id) =>
      hasItem(column, id),
    );
  // Rows: accounts the account chips pass that have a column the Pokémon chips find (picked
  // accounts always show). Columns: those found for any shown row.
  // Filtered from the side nav, the group filters don't show (the pick decides).
  const activeGroupFilter = pageScope.scoped ? NO_GROUP_FILTER : groupFilter;
  const shown = sorted.filter(
    (a) =>
      passesGroupFilter(activeGroupFilter, infoOf(a), a) &&
      search.matchesAccount(a) &&
      (!search.searchesPokemon ||
        search.pickedAccounts.has(a.id) ||
        columns.some((c) => columnMatches(a, c))),
  );
  const foundColumns = search.searchesPokemon
    ? columns.filter((c) => shown.some((a) => columnMatches(a, c)))
    : columns;
  const sortedColumns = sortColumns(foundColumns, columnSort, {
    dex: (c) => c.pokemon.pokemon?.dex ?? null,
    name: columnName,
    needed: (c) => shown.reduce((sum, a) => sum + stillNeeded(slotsFor(a, c)), 0),
    count: (c) => c.count,
  });
  // Columns drag in the table while it shows every column of the page (a drag in another sort
  // saves the order shown and switches to Your Order, like the Outbox).
  const columnDrag = useColumnDrag(sortedColumns, {
    disabled: search.searchesPokemon || sortedColumns.length < 2,
    onDrop: (ids) => {
      setProblem(null);
      if (columnSort !== "own") setColumnSort("own");
      return reorder({ variables: { ids, pageId: page?.id ?? null } }).catch((err: Error) =>
        setProblem(`Couldn't save the column order: ${err.message}`),
      );
    },
  });
  const shownColumns = columnDrag.columns;
  /** What's still needed in the columns shown. */
  const neededShown = (account: Account) =>
    shownColumns.reduce((sum, c) => sum + stillNeeded(slotsFor(account, c)), 0);
  const dragOff = isGroupFilterOn(activeGroupFilter) || search.filtering || pageScope.single;
  const dragOptions = {
    groups: groupInfo,
    tab: "WISHLIST" as const,
    ownOrder: sort.key === "own",
    onUseOwnOrder: () => sortBy.onChange({ key: "own", dir: "asc" }),
    disabled: dragOff,
    onProblem: setProblem,
  };
  const drag = useTableDrag(shown, dragOptions);
  const tableBoxRef = useRef<HTMLDivElement>(null);
  const showsTable =
    view === "list" && columns.length > 0 && shown.length > 0 && shownColumns.length > 0;
  const tableHeight = useFitHeight(tableBoxRef, showsTable);
  const notesAccount = (me?.accounts ?? []).find((a) => a.id === notesFor) ?? null;

  const boxes = useWishBoxes(setProblem);

  const avatar = (column: WishlistColumn, size: number) =>
    column.pokemon.pokemon ? (
      <PokemonAvatar pokemon={column.pokemon.pokemon} size={size} owned={column.pokemon} />
    ) : null;

  /** A column's name, with a note mark when it has a note (shown on hover). */
  const nameOf = (column: WishlistColumn) => (
    <>
      {columnName(column)}
      {column.note && (
        <StickyNote size={11} aria-hidden className="text-muted ml-0.5 inline align-baseline" />
      )}
    </>
  );
  const hoverText = (column: WishlistColumn) =>
    [columnName(column), column.note].filter(Boolean).join(": ");

  const sortLabel = COLUMN_SORT_LABELS[columnSortKey(columnSort)];

  const notesButton = (account: Account, className: string) => {
    const open = account.notes.filter((n) => n.tab === "WISHLIST" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Wishlist notes for ${account.name}${open ? ` (${open} open)` : ""}`}
        title="Notes"
        className={className}
      >
        <StickyNote size={15} aria-hidden />
        {open > 0 && <span className="text-xs font-semibold">{open}</span>}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={wishlistHelp}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Wishlist{page ? `: ${page.name}` : ""}
            </h1>
            <p className="text-muted mt-1 text-sm">
              What each account still needs. Click a box to change it.
            </p>
          </div>
          {me && (
            <button type="button" className={button.cancel} onClick={() => setEditing(true)}>
              <Settings2 size={16} aria-hidden />
              Edit Columns
            </button>
          )}
        </div>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the Wishlist: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the Wishlist" />
      ) : pageMissing ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">This Wishlist page isn&apos;t there anymore</p>
          <p className="text-muted max-w-sm text-sm">It may have been deleted.</p>
          <Link href={wishlistPageHref(null, scopeId)} className={button.save}>
            Go to All Columns
          </Link>
        </div>
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && me.accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">The Wishlist is kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {allColumns.length > 0 && search.box}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <WishlistPageMenu
              pages={pages}
              current={page}
              scopeId={scopeId}
              onNew={() => setPageDialog("new")}
              onEdit={() => setPageDialog("edit")}
            />
            {!pageScope.single && <SortBy label="Sort Accounts By" {...sortBy} />}
            <ColumnSortBy value={columnSort} onChange={setColumnSort} />
            {!pageScope.scoped && bulk.toggle}
            <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
            {!pageScope.scoped && (
              <GroupFilterBar
                groups={me.groups}
                accounts={me.accounts}
                value={groupFilter}
                onChange={setGroupFilter}
              />
            )}
          </div>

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
              <p className="font-medium">
                {page && allColumns.length > 0 ? "No columns on this page" : "No columns yet"}
              </p>
              <p className="text-muted max-w-sm text-sm">
                {page && allColumns.length > 0
                  ? "Its filter doesn't pick any columns. Edit the page, or add a column here."
                  : "Add the Pokémon your accounts should have."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {page && allColumns.length > 0 && (
                  <button
                    type="button"
                    className={button.cancel}
                    onClick={() => setPageDialog("edit")}
                  >
                    Edit Page
                  </button>
                )}
                <button type="button" className={button.save} onClick={() => setEditing(true)}>
                  Edit Columns
                </button>
              </div>
            </div>
          ) : shown.length === 0 || shownColumns.length === 0 ? (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          ) : view === "list" ? (
            // Scrolls both ways inside a box that ends on screen, so the header row, the account
            // column and the sideways scrollbar stay in view.
            <div
              ref={tableBoxRef}
              className="border-border bg-surface relative w-fit max-w-full overflow-auto rounded-xl border"
              style={{ maxHeight: tableHeight }}
            >
              <TableDragContext drag={drag}>
                <table className="border-collapse text-sm">
                  <thead>
                    <ColumnHeaderDrag drag={columnDrag} copy={(c) => columnCopy(c)}>
                      <th className={`bg-surface sticky top-0 left-0 z-[3] ${CORNER_DIVIDER}`}>
                        <span className="sr-only">Account</span>
                      </th>
                      {shownColumns.map((c, i) => (
                        <ColumnHeader
                          key={c.id}
                          column={c}
                          scope="col"
                          aria-label={columnName(c)}
                          title={hoverText(c)}
                          className={`bg-surface sticky top-0 z-[2] p-0 align-bottom ${i > 0 ? HEADER_COLUMN_LINE : HEADER_DIVIDER}`}
                        >
                          <span className="flex flex-col items-center gap-0.5">
                            {avatar(c, 36)}
                            <span className="max-w-28 text-center text-xs leading-tight font-semibold">
                              {nameOf(c)}
                            </span>
                          </span>
                        </ColumnHeader>
                      ))}
                      <th
                        scope="col"
                        className={`bg-surface text-muted sticky top-0 z-[2] px-3 py-2 text-left align-bottom text-xs font-semibold ${shownColumns.length ? HEADER_COLUMN_LINE : HEADER_DIVIDER}`}
                      >
                        Needed
                      </th>
                    </ColumnHeaderDrag>
                  </thead>
                  <GroupedRows
                    drag={drag}
                    colSpan={shownColumns.length + 2}
                    renderRow={(account, row) => (
                      <tr ref={row.setNode} style={row.style} className="border-border border-t">
                        <th
                          scope="row"
                          style={groupStripStyle(
                            infoOf(account),
                            "left",
                            "inset -1px 0 0 var(--border)",
                          )}
                          className={`${row.cellBg} sticky left-0 z-[1] px-2 py-1.5 text-left font-medium whitespace-nowrap sm:px-3`}
                        >
                          {/* A fixed width (TABLE_NAME_WIDTH), so every name cell matches. */}
                          <span className={`flex items-center gap-2 ${TABLE_NAME_WIDTH}`}>
                            {row.grip}
                            <TeamEmblem team={account.team} outline="white" />
                            <NotesName
                              name={account.name}
                              open={
                                account.notes.filter((n) => n.tab === "WISHLIST" && !n.done).length
                              }
                              label="Wishlist"
                              onOpen={() => setNotesFor(account.id)}
                            />
                          </span>
                        </th>
                        {shownColumns.map((c, i) => (
                          <td
                            key={c.id}
                            className={`px-2 py-1.5 ${i > 0 ? "border-border border-l" : ""} ${columnDrag.activeId === c.id ? "opacity-40" : ""}`}
                          >
                            <span className="flex justify-center gap-1">{boxes(account, c)}</span>
                          </td>
                        ))}
                        <td
                          className={`px-3 font-semibold tabular-nums ${shownColumns.length ? "border-border border-l" : ""}`}
                        >
                          {neededShown(account)}
                        </td>
                      </tr>
                    )}
                  />
                </table>
              </TableDragContext>
            </div>
          ) : (
            <>
              <label className="flex w-fit items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showAll}
                  onChange={(e) => setShowAll(e.target.checked)}
                  className="accent-celadon-blue size-4"
                />
                Show finished Pokémon too
              </label>
              <GroupedAccountList
                {...dragOptions}
                accounts={shown}
                label="Accounts"
                layout="grid"
                cardRem={ACCOUNT_CARD_REM}
                renderCard={(account, sortable) => {
                  const listed = shownColumns.filter(
                    (c) => showAll || stillNeeded(slotsFor(account, c)) > 0,
                  );
                  return (
                    <AccountCardShell
                      key={account.id}
                      account={account}
                      sortable={sortable}
                      actions={
                        <>
                          <span className="text-sm font-semibold tabular-nums">
                            <span className="sr-only">Pokémon needed: </span>
                            {neededShown(account)}
                          </span>
                          {notesButton(account, `${headerButtonClass} w-auto min-w-8 gap-0.5 px-1`)}
                        </>
                      }
                    >
                      <div className="w-[22.25rem] max-w-[calc(100vw-2.5rem)]">
                        {listed.length === 0 ? (
                          <p className="text-muted p-3 text-center text-sm">Nothing needed.</p>
                        ) : (
                          <ul
                            className="divide-border flex flex-col divide-y"
                            aria-label={`${account.name}'s Wishlist`}
                          >
                            {listed.map((c) => (
                              <li key={c.id} className="flex items-center gap-2 px-1 py-1.5">
                                {avatar(c, 36)}
                                <span className="flex min-w-0 flex-1 flex-col" title={hoverText(c)}>
                                  <span className="truncate text-sm font-medium">{nameOf(c)}</span>
                                  <span className="text-muted text-xs">
                                    {neededText(slotsFor(account, c))}
                                  </span>
                                </span>
                                <span className="flex max-w-[45%] flex-wrap justify-end gap-1">
                                  {boxes(account, c)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </AccountCardShell>
                  );
                }}
              />
            </>
          )}
        </>
      ) : null}

      <WishlistColumnsDialog
        open={editing}
        columns={allColumns}
        tags={tags}
        page={page}
        accounts={me?.accounts ?? NONE}
        sortNote={
          columnSort === "own"
            ? null
            : `The table is sorted by ${sortLabel}; pick Your Order in Sort Pokémon By to see this order there.`
        }
        onClose={() => setEditing(false)}
      />
      <WishlistPageDialog
        open={pageDialog !== null}
        page={pageDialog === "edit" ? page : null}
        columns={allColumns}
        tags={tags}
        onClose={() => setPageDialog(null)}
        onSaved={(id) => {
          setPageDialog(null);
          if (id !== page?.id) router.push(wishlistPageHref(id, scopeId));
        }}
        onDeleted={() => {
          setPageDialog(null);
          router.push(wishlistPageHref(null, scopeId));
        }}
      />
      <NotesDialog account={notesAccount} tab="WISHLIST" onClose={() => setNotesFor(null)} />
    </div>
  );
}

/** The lifted copy of a column being dragged: its picture and name. */
function columnCopy(column: WishlistColumn) {
  return (
    <div className="bg-surface border-border flex w-max flex-col items-center gap-0.5 rounded-lg border px-3 py-2 shadow-lg">
      {column.pokemon.pokemon && (
        <PokemonAvatar pokemon={column.pokemon.pokemon} size={36} owned={column.pokemon} />
      )}
      <span className="max-w-28 text-center text-xs leading-tight font-semibold">
        {columnName(column)}
      </span>
    </div>
  );
}

/**
 * Sort Pokémon By: the columns' order (Sort Accounts By orders the rows). Your Order is the one
 * set by dragging; the others have a direction.
 */
function ColumnSortBy({
  value,
  onChange,
}: {
  value: ColumnSort;
  onChange: (next: ColumnSort) => void;
}) {
  const key = columnSortKey(value);
  const asc = value.endsWith(":asc");
  const Icon = asc ? ArrowUp : ArrowDown;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="flex items-center gap-2 font-medium">
        Sort Pokémon By
        <select
          value={key}
          onChange={(e) => onChange(startColumnSort(e.target.value as ColumnSortKey))}
          className="border-border bg-field text-foreground hover:bg-highlight rounded-full border px-3 py-1.5 font-normal transition-colors"
        >
          {COLUMN_SORT_KEYS.map((k) => (
            <option key={k} value={k}>
              {COLUMN_SORT_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      {key !== "own" && (
        <button
          type="button"
          onClick={() => onChange(`${key}:${asc ? "desc" : "asc"}` as ColumnSort)}
          title={asc ? "Sort Pokémon Descending" : "Sort Pokémon Ascending"}
          aria-label={asc ? "Sort Pokémon Descending" : "Sort Pokémon Ascending"}
          className="border-border text-foreground hover:bg-highlight inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-medium"
        >
          <Icon size={14} aria-hidden />
          {asc ? "Ascending" : "Descending"}
        </button>
      )}
    </div>
  );
}
