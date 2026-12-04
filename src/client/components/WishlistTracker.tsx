"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { ArrowLeftRight, Check, Minus, Settings2, StickyNote } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { WishlistQuery as WishlistData } from "@/gql/graphql";
import {
  nextState,
  slotsOf,
  stillNeeded,
  trimSlots,
  WISHLIST_FLAGS,
  WISH_LABELS,
  WISH_STATES,
  type WishState,
} from "@/lib/wishlist";
import { SetWishlistSlotMutation, WishlistQuery } from "../operations";
import { AccountCardShell, headerButtonClass } from "./AccountCardShell";
import { useAccountSearch } from "./AccountSearch";
import { GroupedRows, TableDragContext, useTableDrag } from "./DraggableRows";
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
import { toView } from "./OwnedPokemon";
import { PokemonAvatar } from "./PokemonBadges";
import { ACCOUNT_CARD_REM } from "./PokemonTile";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";
import { useSavedView, ViewToggle } from "./ViewToggle";
import { columnName, WishlistColumnsDialog, type WishlistColumn } from "./WishlistColumnsDialog";

type Account = WishlistData["me"]["accounts"][number];

/** List: accounts against columns. Cards: a card per account, like /battle/fire. */
const VIEWS = ["list", "cards"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { list: "List", cards: "Cards" };

const NONE: never[] = [];

/** Each state looks different by its icon and its outline, not just its color. */
const BOX_CLASS: Record<WishState, string> = {
  NEED: "border-2 border-foreground/60 bg-surface hover:bg-highlight",
  HAS: "border-2 border-brand bg-brand text-on-brand",
  REPLACE: "border-2 border-gold bg-gold text-on-gold",
  SKIP: "border-2 border-dashed border-border text-muted",
};

function BoxIcon({ state }: { state: WishState }) {
  if (state === "HAS") return <Check size={16} strokeWidth={3} aria-hidden />;
  if (state === "REPLACE") return <ArrowLeftRight size={15} strokeWidth={2.5} aria-hidden />;
  if (state === "SKIP") return <Minus size={16} aria-hidden />;
  return null;
}

/** A box's look without the button (the legend). */
function BoxSample({ state }: { state: WishState }) {
  return (
    <span className={`grid size-6 shrink-0 place-items-center rounded-md ${BOX_CLASS[state]}`}>
      <BoxIcon state={state} />
    </span>
  );
}

/** One box: a click moves it on (Needs → Has → Replace → Not Needed → Needs). */
function WishBox({
  state,
  label,
  onClick,
}: {
  state: WishState;
  label: string;
  onClick: () => void;
}) {
  const text = `${label}: ${WISH_LABELS[state]}`;
  return (
    <button
      type="button"
      aria-label={text}
      title={text}
      onClick={onClick}
      className={`grid size-8 shrink-0 place-items-center rounded-md transition-colors ${BOX_CLASS[state]}`}
    >
      <BoxIcon state={state} />
    </button>
  );
}

/** "2 needed · 1 to replace" (empty parts left out). */
function neededText(slots: readonly WishState[]): string {
  const need = slots.filter((s) => s === "NEED").length;
  const replace = slots.filter((s) => s === "REPLACE").length;
  return (
    [need > 0 && `${need} needed`, replace > 0 && `${replace} to replace`]
      .filter(Boolean)
      .join(" · ") || "Done"
  );
}

/**
 * The Wishlist: what each account still needs. The owner picks the columns (Edit Columns); each
 * account has `count` boxes per column, and a click on one moves it through Needs, Has, Replace
 * and Not Needed. Shown as a table (accounts against columns) or as account cards listing what
 * each one still needs; both drag to reorder. The search picks rows (account, group and team chips)
 * and columns (tag and text chips) apart: Ash and "mewtwo" show Ash's Mewtwo boxes.
 * With `scopeId` (/wishlist/<id>, from the side nav) the rows are that account or group's.
 */
export function WishlistTracker({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(WishlistQuery);
  const [setSlot] = useMutation(SetWishlistSlotMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [groupFilter, setGroupFilter] = useState(NO_GROUP_FILTER);
  const [view, setView] = useSavedView("celadon.wishlistView", VIEWS, "list");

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

  /** An account's boxes for a column (marks for deleted columns are ignored). */
  const slotsFor = (account: Account, column: WishlistColumn) =>
    slotsOf(account.wishlist.find((m) => m.columnId === column.id)?.slots, column.count);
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
    placeholder: "Account, group, team, Pokémon, tag or dex number",
  });
  const columnMatches = (account: Account, column: WishlistColumn) =>
    search.matchesPokemon(account, column.pokemon);
  // Rows: accounts the account chips pass that have a column the Pokémon chips find (picked
  // accounts always show). Columns: those found for any shown row.
  // Filtered from the side nav, the group filters don't show (the pick decides).
  const activeGroupFilter = pageScope.scoped ? NO_GROUP_FILTER : groupFilter;
  const shown = sorted.filter(
    (a) =>
      passesGroupFilter(activeGroupFilter, infoOf(a)) &&
      search.matchesAccount(a) &&
      (!search.searchesPokemon ||
        search.pickedAccounts.has(a.id) ||
        columns.some((c) => columnMatches(a, c))),
  );
  const shownColumns = search.searchesPokemon
    ? columns.filter((c) => shown.some((a) => columnMatches(a, c)))
    : columns;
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
  const notesAccount = (me?.accounts ?? []).find((a) => a.id === notesFor) ?? null;

  function click(account: Account, column: WishlistColumn, index: number) {
    const slots = slotsFor(account, column);
    slots[index] = nextState(slots[index]!);
    const saved = trimSlots(slots);
    const others = account.wishlist.filter((m) => m.columnId !== column.id);
    const wishlist = saved.length
      ? [...others, { __typename: "WishlistMark" as const, columnId: column.id, slots: saved }]
      : others;
    setProblem(null);
    setSlot({
      variables: { accountId: account.id, columnId: column.id, index, state: slots[index]! },
      optimisticResponse: {
        setWishlistSlot: { __typename: "GoAccount", id: account.id, wishlist },
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't save ${account.name}'s ${columnName(column)}: ${err.message}`),
    );
  }

  const boxes = (account: Account, column: WishlistColumn) => {
    const slots = slotsFor(account, column);
    const name = columnName(column);
    return slots.map((state, i) => (
      <WishBox
        key={i}
        state={state}
        label={
          slots.length > 1
            ? `${name} ${i + 1} of ${slots.length} for ${account.name}`
            : `${name} for ${account.name}`
        }
        onClick={() => click(account, column, i)}
      />
    ));
  };

  const avatar = (column: WishlistColumn, size: number) =>
    column.pokemon.pokemon ? (
      <PokemonAvatar pokemon={column.pokemon.pokemon} size={size} shiny={column.pokemon.shiny} />
    ) : null;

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Wishlist</h1>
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

      {error && <Alert tone="error">Couldn&apos;t load the Wishlist: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the Wishlist…
        </div>
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && me.accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">The Wishlist is kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {columns.length > 0 && search.box}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            {!pageScope.single && <SortBy {...sortBy} />}
            {!pageScope.scoped && bulk.toggle}
            <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
            {!pageScope.scoped && (
              <GroupFilterBar groups={me.groups} value={groupFilter} onChange={setGroupFilter} />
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
              <p className="font-medium">No columns yet</p>
              <p className="text-muted max-w-sm text-sm">
                Add the Pokémon your accounts should have.
              </p>
              <button type="button" className={button.save} onClick={() => setEditing(true)}>
                Edit Columns
              </button>
            </div>
          ) : shown.length === 0 || shownColumns.length === 0 ? (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          ) : view === "list" ? (
            <div className="border-border bg-surface max-w-full overflow-x-auto rounded-xl border">
              <TableDragContext drag={drag}>
                <table className="border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="bg-surface sticky left-0 z-[1]">
                        <span className="sr-only">Account</span>
                      </th>
                      {shownColumns.map((c) => (
                        <th key={c.id} scope="col" className="px-2 py-2 align-bottom">
                          <span className="flex flex-col items-center gap-0.5">
                            {avatar(c, 36)}
                            <span className="max-w-28 text-center text-xs leading-tight font-semibold">
                              {columnName(c)}
                            </span>
                            {c.count > 1 && (
                              <span className="text-muted text-xs tabular-nums">×{c.count}</span>
                            )}
                          </span>
                        </th>
                      ))}
                      <th
                        scope="col"
                        className="text-muted px-3 py-2 text-left align-bottom text-xs font-semibold"
                      >
                        Needed
                      </th>
                    </tr>
                  </thead>
                  <GroupedRows
                    drag={drag}
                    colSpan={shownColumns.length + 2}
                    renderRow={(account, row) => (
                      <tr ref={row.setNode} style={row.style} className="border-border border-t">
                        <th
                          scope="row"
                          style={groupStripStyle(infoOf(account))}
                          className={`${row.cellBg} sticky left-0 z-[1] px-2 py-1.5 text-left font-medium whitespace-nowrap sm:px-3`}
                        >
                          <span className="flex items-center gap-2">
                            {row.grip}
                            <TeamEmblem team={account.team} />
                            <span className="max-w-24 truncate sm:max-w-40">{account.name}</span>
                            {notesButton(
                              account,
                              "text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1",
                            )}
                          </span>
                        </th>
                        {shownColumns.map((c) => (
                          <td key={c.id} className="px-2 py-1.5">
                            <span className="flex justify-center gap-1">{boxes(account, c)}</span>
                          </td>
                        ))}
                        <td className="px-3 font-semibold tabular-nums">{neededShown(account)}</td>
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
                                <span className="flex min-w-0 flex-1 flex-col">
                                  <span className="truncate text-sm font-medium">
                                    {columnName(c)}
                                  </span>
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

      <WishlistColumnsDialog open={editing} columns={columns} onClose={() => setEditing(false)} />
      <NotesDialog account={notesAccount} tab="WISHLIST" onClose={() => setNotesFor(null)} />
    </div>
  );
}
