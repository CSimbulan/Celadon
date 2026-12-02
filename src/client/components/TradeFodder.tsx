"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Minus, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FLAG_LABELS, TRADE_FLAGS } from "@/lib/owned-pokemon";
import {
  DATA_FILTER_LABELS,
  DATA_FILTERS,
  QUANTITY_MAX,
  type DataFilter,
  type TradeFilter,
} from "@/lib/trade";
import {
  DeleteTradeFodderMutation,
  TradeFodderQuery,
  UpdateTradeFodderMutation,
} from "../operations";
import { ConfirmDelete } from "./Dialog";
import {
  GroupChip,
  GroupedAccountList,
  GroupFilterBar,
  isGroupFilterOn,
  nameWithGroup,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
} from "./Groups";
import { NotesDialog } from "./Notes";
import { detailsSummary, FlagBadges, OwnedPokemonLabel, ownedName, toView } from "./OwnedPokemon";
import { PokemonTags, TypeBadge } from "./PokemonBadges";
import { TradeFodderDialog, type TradeDialogMode, type TradeEntry } from "./TradeFodderDialog";
import { SortBy, usePageSort } from "./SortBy";
import { TeamBanner } from "./TeamBanner";
import { TeamEmblem } from "./TeamChip";
import { Alert, button, CeladonGradient } from "./ui";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function matchesFilter(entry: TradeEntry, filter: TradeFilter): boolean {
  if (!filter) return true;
  if ((DATA_FILTERS as readonly string[]).includes(filter))
    return !!entry.pokemon.pokemon?.[filter as DataFilter];
  return entry.pokemon[filter as (typeof TRADE_FLAGS)[number]];
}

/** Dex order, then name, so an account's list reads like the Pokédex. */
function compareEntries(a: TradeEntry, b: TradeEntry) {
  const dex = (e: TradeEntry) => e.pokemon.pokemon?.dex ?? Number.MAX_SAFE_INTEGER;
  return (
    dex(a) - dex(b) ||
    ownedName(a.pokemon).localeCompare(ownedName(b.pokemon)) ||
    a.id.localeCompare(b.id)
  );
}

/**
 * Trade Fodder: the Pokémon each account has to trade, in one list grouped by account. Search,
 * an account filter and a tag filter narrow it; +/− change a quantity in place.
 */
const NONE: never[] = [];

export function TradeFodder() {
  const { data, loading, error } = useQuery(TradeFodderQuery);
  const [updateEntry] = useMutation(UpdateTradeFodderMutation);
  const [deleteEntry, deleting] = useMutation(DeleteTradeFodderMutation);
  const [dialog, setDialog] = useState<TradeDialogMode | null>(null);
  const [toDelete, setToDelete] = useState<TradeEntry | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [tagFilter, setTagFilter] = useState<TradeFilter>(null);
  const [groupFilter, setGroupFilter] = useState(NO_GROUP_FILTER);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  // By default in the owner's own Trade order (dragged here), falling back to the General order.
  const {
    sorted: accounts,
    sort,
    sortBy,
  } = usePageSort(me?.accounts ?? NONE, {
    page: "trade",
    ownLabel: "Trade Order",
    extraLabel: "Pokémon Count",
    extraOf: (a) =>
      (me?.tradeFodder ?? [])
        .filter((e) => e.accountId === a.id)
        .reduce((sum, e) => sum + e.quantity, 0),
    groupInfo,
  });
  const accountIds = new Set(accounts.map((a) => a.id));
  const entries: TradeEntry[] = (me?.tradeFodder ?? [])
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
  const sections = accounts
    .filter((a) => !accountFilter || a.id === accountFilter)
    .filter((a) => passesGroupFilter(groupFilter, a.groupId ? groupInfo.get(a.groupId) : undefined))
    // While filtering, accounts with nothing that matches are left out.
    .filter((a) => !filtering || itemsOf(a.id).length > 0 || a.id === accountFilter);

  function changeQuantity(entry: TradeEntry, by: number) {
    if (!me) return;
    const quantity = Math.min(Math.max(entry.quantity + by, 1), QUANTITY_MAX);
    if (quantity === entry.quantity) return;
    setProblem(null);
    updateEntry({
      variables: { id: entry.id, quantity },
      optimisticResponse: {
        updateTradeFodder: {
          __typename: "User",
          id: me.id,
          tradeFodder: me.tradeFodder.map((e) => (e.id === entry.id ? { ...e, quantity } : e)),
        },
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't change ${ownedName(entry.pokemon, TRADE_FLAGS)}: ${err.message}`),
    );
  }

  const notesButton = (account: {
    id: string;
    name: string;
    notes: { tab: string; done: boolean }[];
  }) => {
    const open = account.notes.filter((n) => n.tab === "TRADE" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Trade notes for ${account.name}${open ? ` (${open} open)` : ""}`}
        className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
      >
        <StickyNote size={15} aria-hidden />
        {open > 0 && <span className="text-foreground text-xs font-semibold">{open}</span>}
      </button>
    );
  };

  const iconButton = (
    label: string,
    onClick: () => void,
    icon: React.ReactNode,
    disabled = false,
  ) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="text-muted hover:text-foreground grid size-8 place-items-center rounded-md disabled:opacity-30"
    >
      {icon}
    </button>
  );

  const fieldClass =
    "border-border bg-field rounded-lg border px-3 py-2 text-base outline-none focus:border-brand-text focus:ring-brand/30 focus:ring-2 sm:text-sm";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trade Fodder</h1>
          <p className="text-muted mt-1 text-sm">
            What each account has to trade. Adding one an account already has adds to its count.
          </p>
        </div>
        {accounts.length > 0 && (
          <button
            type="button"
            className={button.save}
            onClick={() => setDialog({ kind: "add", accountId: accountFilter || accounts[0]!.id })}
          >
            <Plus size={16} aria-hidden />
            Add Pokémon
          </button>
        )}
      </div>

      {error && <Alert tone="error">Couldn&apos;t load Trade Fodder: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading Trade Fodder…
        </div>
      ) : me && accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">Trade Fodder is kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
        </div>
      ) : me ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="trade-search" className="text-sm font-medium">
                Search
              </label>
              <input
                id="trade-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, dex number or note"
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="trade-account-filter" className="text-sm font-medium">
                Account
              </label>
              <select
                id="trade-account-filter"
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
              <label htmlFor="trade-tag-filter" className="text-sm font-medium">
                Pokémon Tag
              </label>
              <select
                id="trade-tag-filter"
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
            <GroupFilterBar groups={me.groups} value={groupFilter} onChange={setGroupFilter} />
          </div>

          <p className="text-sm" role="status">
            <span className="font-semibold">{total}</span>{" "}
            {filtering ? "matching Pokémon" : "Pokémon to trade"}
          </p>

          {sections.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          )}

          <GroupedAccountList
            accounts={sections}
            groups={groupInfo}
            tab="TRADE"
            layout="stack"
            label="Accounts"
            grouped={sort.key === "own"}
            disabled={filtering || isGroupFilterOn(groupFilter)}
            onProblem={setProblem}
            renderCard={(account, { setNode, style, isDragging, setHandle, handleProps }) => {
              const items = itemsOf(account.id);
              return (
                <li
                  key={account.id}
                  ref={setNode}
                  style={style}
                  className={isDragging ? "relative z-10 rounded-xl shadow-lg" : undefined}
                >
                  <section
                    aria-labelledby={`trade-${account.id}`}
                    className="border-border bg-surface overflow-hidden rounded-xl border"
                  >
                    <TeamBanner team={account.team} size="section" />
                    <CeladonGradient />
                    <div
                      ref={setHandle}
                      {...handleProps}
                      className={
                        "border-border flex touch-none items-center gap-2 border-b px-3 py-2 " +
                        (filtering || isGroupFilterOn(groupFilter)
                          ? ""
                          : "cursor-grab active:cursor-grabbing")
                      }
                    >
                      <TeamEmblem team={account.team} />
                      <h2 id={`trade-${account.id}`} className="min-w-0 truncate font-semibold">
                        {account.name}
                      </h2>
                      {sort.key !== "own" && account.groupId && groupInfo.get(account.groupId) && (
                        <GroupChip info={groupInfo.get(account.groupId)!} />
                      )}
                      <span className="text-muted text-sm tabular-nums">
                        {items.reduce((sum, e) => sum + e.quantity, 0)}
                      </span>
                      <span className="flex-1" />
                      {notesButton(account)}
                    </div>
                    {items.length > 0 ? (
                      <ul className="divide-border divide-y">
                        {items.map((entry) => {
                          const name = ownedName(entry.pokemon, TRADE_FLAGS);
                          return (
                            <li
                              key={entry.id}
                              aria-label={name}
                              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
                            >
                              <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                                <OwnedPokemonLabel pokemon={entry.pokemon} types={false} />
                                <p className="flex flex-wrap items-center gap-1 pl-10">
                                  {entry.pokemon.pokemon?.types.map((t) => (
                                    <TypeBadge key={t} type={t} label size={16} />
                                  ))}
                                  <FlagBadges pokemon={entry.pokemon} flags={TRADE_FLAGS} />
                                  {entry.pokemon.pokemon && (
                                    <PokemonTags pokemon={entry.pokemon.pokemon} />
                                  )}
                                </p>
                                {detailsSummary(entry.pokemon) && (
                                  <p className="text-muted pl-10 text-xs">
                                    {detailsSummary(entry.pokemon)}
                                  </p>
                                )}
                                {entry.note && (
                                  <p className="text-muted pl-10 text-sm break-words">
                                    {entry.note}
                                  </p>
                                )}
                              </div>
                              <div className="ml-auto flex items-center">
                                {iconButton(
                                  `Fewer ${name}`,
                                  () => changeQuantity(entry, -1),
                                  <Minus size={15} aria-hidden />,
                                  entry.quantity <= 1,
                                )}
                                <span
                                  className="min-w-8 text-center font-semibold tabular-nums"
                                  aria-label={`Quantity ${entry.quantity}`}
                                >
                                  ×{entry.quantity}
                                </span>
                                {iconButton(
                                  `More ${name}`,
                                  () => changeQuantity(entry, 1),
                                  <Plus size={15} aria-hidden />,
                                  entry.quantity >= QUANTITY_MAX,
                                )}
                                {iconButton(
                                  `Edit ${name}`,
                                  () => setDialog({ kind: "edit", entry }),
                                  <Pencil size={15} aria-hidden />,
                                )}
                                {iconButton(
                                  `Delete ${name}`,
                                  () => setToDelete(entry),
                                  <Trash2 size={15} aria-hidden />,
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-muted px-3 py-4 text-sm">Nothing to trade yet.</p>
                    )}
                  </section>
                </li>
              );
            }}
          />
        </>
      ) : null}

      <TradeFodderDialog
        mode={dialog}
        accounts={accounts}
        entries={entries}
        onClose={() => setDialog(null)}
      />
      <ConfirmDelete
        open={!!toDelete}
        title={`Delete ${toDelete ? ownedName(toDelete.pokemon, TRADE_FLAGS) : "Pokémon"}?`}
        busy={deleting.loading}
        onCancel={() => setToDelete(null)}
        onDelete={() => {
          const entry = toDelete!;
          deleteEntry({ variables: { id: entry.id } })
            .then(() => setToDelete(null))
            .catch((err: Error) => {
              setToDelete(null);
              setProblem(
                `Couldn't delete ${ownedName(entry.pokemon, TRADE_FLAGS)}: ${err.message}`,
              );
            });
        }}
      >
        {toDelete && (
          <>
            {toDelete.quantity === 1 ? "It comes" : `All ${toDelete.quantity} come`} off{" "}
            {accounts.find((a) => a.id === toDelete.accountId)?.name}&apos;s list.
          </>
        )}
      </ConfirmDelete>
      <NotesDialog account={notesAccount} tab="TRADE" onClose={() => setNotesFor(null)} />
    </div>
  );
}
