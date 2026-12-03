"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Plus, StickyNote } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FLAG_LABELS, TRADE_FLAGS } from "@/lib/owned-pokemon";
import { DATA_FILTER_LABELS, DATA_FILTERS, type DataFilter, type TradeFilter } from "@/lib/trade";
import { AddTradeFodderMutation, DeleteTradeFodderMutation, TradeFodderQuery } from "../operations";
import { AccountCardShell, headerButtonClass } from "./AccountCardShell";
import {
  GroupedAccountList,
  GroupFilterBar,
  isGroupFilterOn,
  nameWithGroup,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
} from "./Groups";
import { NotesDialog } from "./Notes";
import { OutboxDialog, type OutboxDialogMode, type OutboxEntry } from "./OutboxDialog";
import { OutboxAddTile, OutboxTile } from "./OutboxTile";
import { ownedName, toInput, toView } from "./OwnedPokemon";
import { ACCOUNT_CARD_REM, SLOT_GRID_FIXED } from "./PokemonTile";
import { useBulkFilter } from "./BulkToggle";
import { SortBy, usePageSort } from "./SortBy";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";
import { useSavedView, ViewToggle } from "./ViewToggle";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function matchesFilter(entry: OutboxEntry, filter: TradeFilter): boolean {
  if (!filter) return true;
  if ((DATA_FILTERS as readonly string[]).includes(filter))
    return !!entry.pokemon.pokemon?.[filter as DataFilter];
  return entry.pokemon[filter as (typeof TRADE_FLAGS)[number]];
}

/** Dex order, then name, so an account's list reads like the Pokédex. */
function compareEntries(a: OutboxEntry, b: OutboxEntry) {
  const dex = (e: OutboxEntry) => e.pokemon.pokemon?.dex ?? Number.MAX_SAFE_INTEGER;
  return (
    dex(a) - dex(b) ||
    ownedName(a.pokemon).localeCompare(ownedName(b.pokemon)) ||
    a.id.localeCompare(b.id)
  );
}

/** List: a row per account. Cards: a card per account, like /battle/fire. */
const VIEWS = ["list", "cards"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { list: "List", cards: "Cards" };

/** How long the Undo bar stays after removing a Pokémon. */
const UNDO_MS = 8000;

const NONE: never[] = [];

/**
 * The Outbox: the Pokémon each account will send to the main account (stored as Trade Fodder).
 * Shown as a row per account (its Pokémon side by side) or as account cards; both drag to
 * reorder. Search, an account filter and a tag filter narrow both; + on an account adds to it, and
 * X on a Pokémon removes it, with Undo (which adds it back, same id, so its notes return too).
 */
export function Outbox() {
  const { data, loading, error } = useQuery(TradeFodderQuery);
  const [deleteEntry] = useMutation(DeleteTradeFodderMutation);
  const [addEntry] = useMutation(AddTradeFodderMutation);
  const [dialog, setDialog] = useState<OutboxDialogMode | null>(null);
  // The last Pokémon removed, while its Undo bar shows.
  const [removed, setRemoved] = useState<{ entry: OutboxEntry; accountName: string } | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [tagFilter, setTagFilter] = useState<TradeFilter>(null);
  const [groupFilter, setGroupFilter] = useState(NO_GROUP_FILTER);
  const [view, setView] = useSavedView("celadon.outboxView", VIEWS, "list");

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("outbox", me?.accounts ?? NONE);
  // By default in the owner's own Outbox order (dragged here), falling back to the General order.
  const {
    sorted: accounts,
    sort,
    sortBy,
  } = usePageSort(bulk.shown, {
    page: "trade",
    ownLabel: "Outbox Order",
    extraLabel: "Pokémon Count",
    extraOf: (a) =>
      (me?.tradeFodder ?? [])
        .filter((e) => e.accountId === a.id)
        .reduce((sum, e) => sum + e.quantity, 0),
    groupInfo,
  });
  const accountIds = new Set(accounts.map((a) => a.id));
  const entries: OutboxEntry[] = (me?.tradeFodder ?? [])
    .filter((e) => accountIds.has(e.accountId))
    .map((e) => ({
      id: e.id,
      accountId: e.accountId,
      quantity: e.quantity,
      note: e.note,
      pokemon: toView(e.pokemon),
    }));
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;

  const q = fold(search.trim());
  const filtering = !!(q || accountFilter || tagFilter);
  const dragOff = filtering || isGroupFilterOn(groupFilter);
  const shown = entries
    .filter(
      (e) =>
        (!accountFilter || e.accountId === accountFilter) &&
        matchesFilter(e, tagFilter) &&
        (!q ||
          fold(ownedName(e.pokemon)).includes(q) ||
          fold(e.note).includes(q) ||
          String(e.pokemon.pokemon?.dex ?? "") === q.replace("#", "")),
    )
    .sort(compareEntries);
  const total = shown.reduce((sum, e) => sum + e.quantity, 0);
  const itemsOf = (accountId: string) => shown.filter((e) => e.accountId === accountId);
  const countOf = (accountId: string) => itemsOf(accountId).reduce((sum, e) => sum + e.quantity, 0);
  const sections = accounts
    .filter((a) => !accountFilter || a.id === accountFilter)
    .filter((a) => passesGroupFilter(groupFilter, a.groupId ? groupInfo.get(a.groupId) : undefined))
    // While filtering, accounts with nothing that matches are left out.
    .filter((a) => !filtering || itemsOf(a.id).length > 0 || a.id === accountFilter);

  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed]);

  function remove(entry: OutboxEntry) {
    if (!me) return;
    const accountName = accounts.find((a) => a.id === entry.accountId)?.name ?? "";
    setProblem(null);
    setRemoved({ entry, accountName });
    deleteEntry({
      variables: { id: entry.id },
      optimisticResponse: {
        deleteTradeFodder: {
          __typename: "User",
          id: me.id,
          tradeFodder: me.tradeFodder.filter((e) => e.id !== entry.id),
        },
      },
    }).catch((err: Error) => {
      setRemoved(null);
      setProblem(`Couldn't remove ${ownedName(entry.pokemon, TRADE_FLAGS)}: ${err.message}`);
    });
  }

  function undo() {
    if (!removed) return;
    const { entry } = removed;
    setRemoved(null);
    addEntry({
      variables: {
        accountId: entry.accountId,
        pokemon: toInput(entry.pokemon),
        quantity: entry.quantity,
        note: entry.note,
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't put back ${ownedName(entry.pokemon, TRADE_FLAGS)}: ${err.message}`),
    );
  }

  const addTo = (accountId: string) => setDialog({ kind: "add", accountId });

  type NotesAccount = { id: string; name: string; notes: { tab: string; done: boolean }[] };
  const notesButton = (account: NotesAccount, className: string) => {
    const open = account.notes.filter((n) => n.tab === "TRADE" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Outbox notes for ${account.name}${open ? ` (${open} open)` : ""}`}
        title="Notes"
        className={className}
      >
        <StickyNote size={15} aria-hidden />
        {open > 0 && <span className="text-xs font-semibold">{open}</span>}
      </button>
    );
  };

  const fieldClass =
    "border-border bg-field rounded-lg border px-3 py-2 text-base outline-none focus:border-brand-text focus:ring-brand/30 focus:ring-2 sm:text-sm";

  const listProps = {
    accounts: sections,
    groups: groupInfo,
    tab: "TRADE" as const,
    label: "Accounts",
    ownOrder: sort.key === "own",
    onUseOwnOrder: () => sortBy.onChange({ key: "own", dir: "asc" }),
    disabled: dragOff,
    onProblem: setProblem,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Outbox</h1>
          <p className="text-muted mt-1 text-sm">
            What each account will send to your main. Adding one an account already has adds to its
            count.
          </p>
        </div>
        {accounts.length > 0 && (
          <button
            type="button"
            className={button.save}
            onClick={() => addTo(accountFilter || accounts[0]!.id)}
          >
            <Plus size={16} aria-hidden />
            Add Pokémon
          </button>
        )}
      </div>

      {error && <Alert tone="error">Couldn&apos;t load the Outbox: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the Outbox…
        </div>
      ) : me && accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">The Outbox is kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="outbox-search" className="text-sm font-medium">
                Search
              </label>
              <input
                id="outbox-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, dex number or note"
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="outbox-account-filter" className="text-sm font-medium">
                Account
              </label>
              <select
                id="outbox-account-filter"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className={fieldClass}
              >
                <option value="">All accounts</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {nameWithGroup(a.name, a.groupId ? groupInfo.get(a.groupId) : undefined)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="outbox-tag-filter" className="text-sm font-medium">
                Pokémon Tag
              </label>
              <select
                id="outbox-tag-filter"
                value={tagFilter ?? ""}
                onChange={(e) => setTagFilter((e.target.value || null) as TradeFilter)}
                className={fieldClass}
              >
                <option value="">All tags</option>
                {TRADE_FLAGS.map((f) => (
                  <option key={f} value={f}>
                    {FLAG_LABELS[f]}
                  </option>
                ))}
                {DATA_FILTERS.map((f) => (
                  <option key={f} value={f}>
                    {DATA_FILTER_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <SortBy {...sortBy} />
            {bulk.toggle}
            <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
            <GroupFilterBar groups={me.groups} value={groupFilter} onChange={setGroupFilter} />
          </div>

          <p className="text-sm" role="status">
            <span className="font-semibold">{total}</span>{" "}
            {filtering ? "matching Pokémon" : "Pokémon to send"}
          </p>

          {sections.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          )}

          {view === "list" ? (
            <GroupedAccountList
              {...listProps}
              layout="stack"
              renderCard={(account, { setNode, style, isDragging, setHandle, handleProps }) => (
                <li
                  key={account.id}
                  ref={setNode}
                  style={style}
                  className={isDragging ? "relative z-10 rounded-xl shadow-lg" : undefined}
                >
                  <section
                    aria-label={account.name}
                    className="border-border bg-surface flex flex-col rounded-xl border sm:flex-row"
                  >
                    {/* The account, then a divider, then its Pokémon. Dragged by this part. */}
                    <div
                      ref={setHandle}
                      {...handleProps}
                      className={
                        "border-border flex shrink-0 touch-none flex-col justify-center gap-1 border-b px-3 py-2 sm:w-44 sm:border-r sm:border-b-0 " +
                        (dragOff ? "" : "cursor-grab active:cursor-grabbing")
                      }
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <TeamEmblem team={account.team} />
                        <h2 className="min-w-0 truncate font-semibold">{account.name}</h2>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted text-sm tabular-nums">
                          {countOf(account.id)} Pokémon
                        </span>
                        {notesButton(
                          account,
                          "text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1",
                        )}
                      </div>
                    </div>
                    <ol
                      className="flex min-w-0 flex-1 flex-wrap gap-1.5 p-2"
                      aria-label={`${account.name}'s Outbox`}
                    >
                      {itemsOf(account.id).map((entry) => (
                        <OutboxTile
                          key={entry.id}
                          entry={entry}
                          accountName={account.name}
                          onEdit={() => setDialog({ kind: "edit", entry })}
                          onRemove={() => remove(entry)}
                        />
                      ))}
                      <OutboxAddTile accountName={account.name} onAdd={() => addTo(account.id)} />
                    </ol>
                  </section>
                </li>
              )}
            />
          ) : (
            <GroupedAccountList
              {...listProps}
              layout="grid"
              cardRem={ACCOUNT_CARD_REM}
              renderCard={(account, sortable) => (
                <AccountCardShell
                  key={account.id}
                  account={account}
                  sortable={sortable}
                  actions={
                    <>
                      <span className="text-sm font-semibold tabular-nums">
                        <span className="sr-only">Pokémon to send: </span>
                        {countOf(account.id)}
                      </span>
                      {notesButton(account, `${headerButtonClass} w-auto min-w-8 gap-0.5 px-1`)}
                    </>
                  }
                >
                  <ol className={SLOT_GRID_FIXED} aria-label={`${account.name}'s Outbox`}>
                    {itemsOf(account.id).map((entry) => (
                      <OutboxTile
                        key={entry.id}
                        entry={entry}
                        accountName={account.name}
                        onEdit={() => setDialog({ kind: "edit", entry })}
                        onRemove={() => remove(entry)}
                      />
                    ))}
                    <OutboxAddTile accountName={account.name} onAdd={() => addTo(account.id)} />
                  </ol>
                </AccountCardShell>
              )}
            />
          )}
        </>
      ) : null}

      <OutboxDialog
        mode={dialog}
        accounts={accounts}
        entries={entries}
        onClose={() => setDialog(null)}
        onDelete={(entry) => {
          setDialog(null);
          remove(entry);
        }}
      />
      {removed && (
        <div
          role="status"
          className="border-border bg-surface fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border px-4 py-2.5 text-sm shadow-lg"
        >
          <span className="min-w-0 flex-1">
            Removed {ownedName(removed.entry.pokemon, TRADE_FLAGS)}
            {removed.entry.quantity > 1 ? ` ×${removed.entry.quantity}` : ""} from{" "}
            {removed.accountName}.
          </span>
          <button type="button" className={button.save} onClick={undo}>
            Undo
          </button>
        </div>
      )}
      <NotesDialog account={notesAccount} tab="TRADE" onClose={() => setNotesFor(null)} />
    </div>
  );
}
