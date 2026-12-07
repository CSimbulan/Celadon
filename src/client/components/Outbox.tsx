"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Check, ChevronDown, Plus, StickyNote } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { TRADE_FLAGS } from "@/lib/owned-pokemon";
import {
  OUTBOX_POKEMON_SORT_LABELS,
  OUTBOX_POKEMON_SORTS,
  outboxComparator,
  type OutboxPokemonSort,
} from "@/lib/trade";
import { BULK_SUB_TAB, noteOnPage, type NoteTab } from "@/lib/notes";
import {
  AddBulkTradeFodderMutation,
  AddTradeFodderMutation,
  BulkTradeFodderQuery,
  DeleteBulkTradeFodderMutation,
  DeleteTradeFodderMutation,
  ReorderBulkTradeFodderMutation,
  ReorderTradeFodderMutation,
  TradeFodderQuery,
} from "../operations";
import { outboxHelp } from "../help/outbox";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { AccountCardShell, headerButtonClass, HIGHLIGHT_BORDER } from "./AccountCardShell";
import { useAccountSearch } from "./AccountSearch";
import {
  GroupedAccountList,
  GroupFilterBar,
  isGroupFilterOn,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
} from "./Groups";
import { NotesDialog } from "./Notes";
import { OutboxDialog, type OutboxDialogMode, type OutboxEntry } from "./OutboxDialog";
import { OutboxPokemonList } from "./OutboxTile";
import { ownedName, toInput, toView } from "./OwnedPokemon";
import { ACCOUNT_CARD_REM, SLOT_GRID_FIXED } from "./PokemonTile";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";
import { UndoBar, useUndoAfterRemove } from "./UndoBar";
import { useSavedView, ViewToggle } from "./ViewToggle";

/** List: a row per account. Cards: a card per account, like /battle/fire. */
const VIEWS = ["list", "cards"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { list: "List", cards: "Cards" };

const NONE: never[] = [];

/** Lucky with Main's Highlight, saved per device; on by default. */
const LUCKY_MAIN_KEY = "celadon.outboxLuckyMain";
const ON_OFF = ["on", "off"] as const;

/**
 * Sort Pokémon By (the order inside each account), saved per device and shared by the Outbox and
 * Bulk pages; Your Order by default.
 */
const POKEMON_SORT_KEY = "celadon.outboxPokemonSort";

/** The Bulk page's Show level switch, saved per device; on by default. */
const SHOW_LEVEL_KEY = "celadon.outboxBulkLevel";

/**
 * The documents for each page. The Bulk page's return the bulk entries under the same name
 * (`tradeFodder:`), so the page reads and updates either one the same way.
 */
const DOCS = {
  regular: {
    query: TradeFodderQuery,
    add: AddTradeFodderMutation,
    remove: DeleteTradeFodderMutation,
    reorder: ReorderTradeFodderMutation,
  },
  bulk: {
    query: BulkTradeFodderQuery as typeof TradeFodderQuery,
    add: AddBulkTradeFodderMutation as typeof AddTradeFodderMutation,
    remove: DeleteBulkTradeFodderMutation as typeof DeleteTradeFodderMutation,
    reorder: ReorderBulkTradeFodderMutation as typeof ReorderTradeFodderMutation,
  },
};

/**
 * The Outbox: the Pokémon each account will send to the main account (stored as Trade Fodder).
 * Shown as a row per account (its Pokémon side by side) or as account cards; both drag to
 * reorder, and an account's Pokémon drag to reorder inside it (Sort Pokémon By picks their order). One search box (account, group, team, tag and text chips, any of which can match)
 * narrows both; + on an account adds to it, and
 * X on a Pokémon removes it, with Undo (which adds it back, same id, so its notes return too).
 * With `scopeId` (/outbox/<id>, from the side nav) it shows only that account or group.
 * `bulk` is the Bulk page (/outbox/bulk): the same, with its own Pokémon (shown nowhere else) and
 * a Show level switch. Both share the account order and the Outbox notes.
 */
export function Outbox({
  scopeId,
  bulk: bulkPage = false,
}: { scopeId?: string; bulk?: boolean } = {}) {
  const docs = DOCS[bulkPage ? "bulk" : "regular"];
  // Notes written here are on the Bulk page's sub-tab; the main page's are on none.
  const pageSubTab = bulkPage ? BULK_SUB_TAB : undefined;
  const { data, loading, error } = useQuery(docs.query);
  const [deleteEntry] = useMutation(docs.remove);
  const [addEntry] = useMutation(docs.add);
  const [reorderEntries] = useMutation(docs.reorder);
  const [pokemonSort, setPokemonSort] = useSavedView(POKEMON_SORT_KEY, OUTBOX_POKEMON_SORTS, "own");
  const [showLevel, setShowLevel] = useSavedView(SHOW_LEVEL_KEY, ON_OFF, "on");
  const levelsShown = bulkPage && showLevel === "on";
  const [dialog, setDialog] = useState<OutboxDialogMode | null>(null);
  // The last Pokémon removed, while its Undo bar shows.
  const [removed, setRemoved] = useState<{ entry: OutboxEntry; accountName: string } | null>(null);
  const removal = useUndoAfterRemove();
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState(NO_GROUP_FILTER);
  const [view, setView] = useSavedView("celadon.outboxView", VIEWS, "list");
  const [luckyMain, setLuckyMain] = useSavedView(LUCKY_MAIN_KEY, ON_OFF, "on");
  // A filter, like the group filters: not saved, and off once the page is left.
  const [luckyOnly, setLuckyOnly] = useState(false);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("outbox", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  // By default in the owner's own Outbox order (dragged here), falling back to the General order.
  const {
    sorted: accounts,
    sort,
    sortBy,
  } = usePageSort(pageScope.shown, {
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
  // Every account's entries on this page (hidden accounts' too), then the ones shown here.
  const allEntries: OutboxEntry[] = (me?.tradeFodder ?? []).map((e) => ({
    id: e.id,
    accountId: e.accountId,
    quantity: e.quantity,
    note: e.note,
    createdAt: e.createdAt,
    position: e.position ?? null,
    pokemon: toView(e.pokemon),
  }));
  const entries = allEntries.filter((e) => accountIds.has(e.accountId));
  const comparePokemon = outboxComparator<OutboxEntry>(pokemonSort, {
    dexOf: (e) => e.pokemon.pokemon?.dex ?? null,
    nameOf: (e) => ownedName(e.pokemon),
  });
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;

  // Accounts that are lucky friends with the main account get a gold border (unless switched off).
  const mainAccount = me?.accounts.find((a) => a.main) ?? null;
  const luckyWithMain = useMemo(() => {
    const ids = new Set<string>();
    if (!mainAccount) return ids;
    for (const pair of me?.luckyPairs ?? NONE) {
      if (pair.accountIds.includes(mainAccount.id)) {
        for (const id of pair.accountIds) if (id !== mainAccount.id) ids.add(id);
      }
    }
    return ids;
  }, [me?.luckyPairs, mainAccount]);
  const highlightOf = (accountId: string) =>
    mainAccount && luckyMain === "on" && luckyWithMain.has(accountId)
      ? `Lucky friends with ${mainAccount.name}`
      : null;

  const search = useAccountSearch({
    accounts,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    flags: TRADE_FLAGS,
    placeholder: "Account, group, team, Pokémon, tag, dex number or note",
  });
  const { filtering, pickedAccounts } = search;
  const accountOf = new Map(accounts.map((a) => [a.id, a]));
  // Filtered from the side nav, the group filters don't show (the pick decides).
  const activeGroupFilter = pageScope.scoped ? NO_GROUP_FILTER : groupFilter;
  // Only the main account's lucky friends (while there's a main and the page isn't on one account).
  const activeLuckyOnly = luckyOnly && !!mainAccount && !pageScope.single;
  const dragOff =
    filtering || isGroupFilterOn(activeGroupFilter) || activeLuckyOnly || pageScope.single;
  const shown = entries
    .filter((e) => {
      const account = accountOf.get(e.accountId);
      return !!account && search.matchesAny(account, e.pokemon, [e.note]);
    })
    .sort(comparePokemon);
  const itemsOf = (accountId: string) => shown.filter((e) => e.accountId === accountId);
  const countOf = (accountId: string) => itemsOf(accountId).reduce((sum, e) => sum + e.quantity, 0);
  const sections = accounts
    .filter((a) =>
      passesGroupFilter(activeGroupFilter, a.groupId ? groupInfo.get(a.groupId) : undefined, a),
    )
    .filter((a) => !activeLuckyOnly || luckyWithMain.has(a.id))
    // While filtering, accounts with nothing that matches are left out (but not picked ones).
    .filter((a) => !filtering || itemsOf(a.id).length > 0 || pickedAccounts.has(a.id));
  // Counts only the accounts shown, so the group and lucky filters change it too.
  const total = sections.reduce((sum, a) => sum + countOf(a.id), 0);

  function remove(entry: OutboxEntry) {
    if (!me) return;
    const accountName = accounts.find((a) => a.id === entry.accountId)?.name ?? "";
    setProblem(null);
    setRemoved({ entry, accountName });
    const deleted = deleteEntry({
      variables: { id: entry.id },
      optimisticResponse: {
        deleteTradeFodder: {
          __typename: "User",
          id: me.id,
          tradeFodder: me.tradeFodder.filter((e) => e.id !== entry.id),
        },
      },
    }).then(
      () => true,
      (err: Error) => {
        setRemoved(null);
        setProblem(`Couldn't remove ${ownedName(entry.pokemon, TRADE_FLAGS)}: ${err.message}`);
        return false;
      },
    );
    removal.removing(deleted);
  }

  /**
   * Saves one account's Pokémon in the order dragged (`ids` is every one of them: dragging is off
   * while the search hides some). Sorted another way, like dragging accounts, the order shown
   * becomes Your Order for every account on the page (hidden ones too, so none jumps back to an
   * older order) and the sort switches to it.
   */
  function reorder(accountId: string, ids: string[]) {
    if (!me) return;
    setProblem(null);
    if (pokemonSort !== "own") {
      setPokemonSort("own");
      const others = allEntries.filter((e) => e.accountId !== accountId).sort(comparePokemon);
      ids = [...others.map((e) => e.id), ...ids];
    }
    const place = new Map(ids.map((id, i) => [id, i]));
    reorderEntries({
      variables: { ids },
      optimisticResponse: {
        reorderTradeFodder: {
          __typename: "User",
          id: me.id,
          tradeFodder: me.tradeFodder.map((e) =>
            place.has(e.id) ? { ...e, position: place.get(e.id)! } : e,
          ),
        },
      },
    }).catch((err: Error) => setProblem(`Couldn't reorder the Pokémon: ${err.message}`));
  }

  function undo() {
    if (!removed) return;
    const { entry } = removed;
    setRemoved(null);
    removal.afterRemoved(() =>
      addEntry({
        variables: {
          accountId: entry.accountId,
          pokemon: toInput(entry.pokemon),
          quantity: entry.quantity,
          note: entry.note,
          // Back in its place in the account's own order.
          position: entry.position,
        },
      }).catch((err: Error) =>
        setProblem(`Couldn't put back ${ownedName(entry.pokemon, TRADE_FLAGS)}: ${err.message}`),
      ),
    );
  }

  const addTo = (accountId: string) => setDialog({ kind: "add", accountId });

  type NotesAccount = {
    id: string;
    name: string;
    notes: { tab: NoteTab; subTab?: string | null; done: boolean }[];
  };
  const notesButton = (account: NotesAccount, className: string) => {
    const open = account.notes.filter((n) => noteOnPage(n, "TRADE", pageSubTab) && !n.done).length;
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

  // One account's Pokémon (in the List row or the card), draggable unless the search hides some.
  const pokemonList = (account: { id: string; name: string }, className: string) => (
    <OutboxPokemonList
      entries={itemsOf(account.id)}
      accountName={account.name}
      className={className}
      dragOff={filtering}
      showLevel={levelsShown}
      onReorder={(ids) => reorder(account.id, ids)}
      onEdit={(entry) => setDialog({ kind: "edit", entry })}
      onRemove={remove}
      onAdd={() => addTo(account.id)}
    />
  );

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
      <HeadingRow help={outboxHelp(bulkPage)}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-3">
            <OutboxPages bulk={bulkPage} scopeId={scopeId} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {bulkPage ? "Bulk Outbox" : "Outbox"}
              </h1>
              <p className="text-muted mt-1 text-sm">
                {bulkPage
                  ? "Bulk Pokémon each account will send to your main, kept apart from the Outbox. " +
                    "Adding one an account already has (at the same level) adds to its count."
                  : "What each account will send to your main. Adding one an account already has " +
                    "adds to its count."}
              </p>
            </div>
          </div>
          {accounts.length > 0 && (
            <button
              type="button"
              className={button.save}
              onClick={() =>
                addTo(accounts.find((a) => pickedAccounts.has(a.id))?.id ?? accounts[0]!.id)
              }
            >
              <Plus size={16} aria-hidden />
              Add Pokémon
            </button>
          )}
        </div>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the Outbox: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the Outbox" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && accounts.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">The Outbox is kept per account.</p>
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
            {!pageScope.single && <SortBy {...sortBy} label="Sort Accounts By" />}
            <PokemonSortBy value={pokemonSort} onChange={setPokemonSort} />
            {!pageScope.scoped && bulk.toggle}
            <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
            {bulkPage && (
              <label className="flex items-center gap-2 text-sm whitespace-nowrap">
                <input
                  type="checkbox"
                  role="switch"
                  checked={showLevel === "on"}
                  onChange={(e) => setShowLevel(e.target.checked ? "on" : "off")}
                  className="size-4"
                />
                Show level
              </label>
            )}
            {mainAccount && (
              <LuckyWithMainMenu
                mainName={mainAccount.name}
                highlight={luckyMain === "on"}
                onHighlight={(on) => setLuckyMain(on ? "on" : "off")}
                showOnly={pageScope.single ? null : luckyOnly}
                onShowOnly={setLuckyOnly}
              />
            )}
            {!pageScope.scoped && (
              <GroupFilterBar
                groups={me.groups}
                accounts={me.accounts}
                value={groupFilter}
                onChange={setGroupFilter}
              />
            )}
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
              renderCard={(account, { setNode, style, isDragging, setHandle, handleProps }) => {
                const highlight = highlightOf(account.id);
                return (
                  <li
                    key={account.id}
                    ref={setNode}
                    style={style}
                    className={isDragging ? "relative z-10 rounded-xl shadow-lg" : undefined}
                  >
                    <section
                      aria-label={account.name}
                      title={highlight ?? undefined}
                      className={
                        "bg-surface flex flex-col rounded-xl border sm:flex-row " +
                        (highlight ? HIGHLIGHT_BORDER : "border-border")
                      }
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
                          <TeamEmblem team={account.team} outline="white" />
                          <h2 className="min-w-0 truncate font-semibold">{account.name}</h2>
                          {highlight && <span className="sr-only">{highlight}</span>}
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
                      {pokemonList(account, "flex min-w-0 flex-1 flex-wrap gap-1.5 p-2")}
                    </section>
                  </li>
                );
              }}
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
                  highlight={highlightOf(account.id)}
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
                  {pokemonList(account, SLOT_GRID_FIXED)}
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
        bulk={bulkPage}
      />
      <UndoBar open={!!removed} resetKey={removed} onUndo={undo} onExpire={() => setRemoved(null)}>
        {removed && (
          <>
            Removed {ownedName(removed.entry.pokemon, TRADE_FLAGS)}
            {removed.entry.quantity > 1 ? ` ×${removed.entry.quantity}` : ""} from{" "}
            {removed.accountName}.
          </>
        )}
      </UndoBar>
      <NotesDialog
        account={notesAccount}
        tab="TRADE"
        subTab={pageSubTab}
        onClose={() => setNotesFor(null)}
      />
    </div>
  );
}

/**
 * Sort Pokémon By: the order of the Pokémon inside each account (the accounts' own order is Sort
 * Accounts By). Your Order is the one set by dragging.
 */
function PokemonSortBy({
  value,
  onChange,
}: {
  value: OutboxPokemonSort;
  onChange: (next: OutboxPokemonSort) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      Sort Pokémon By
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as OutboxPokemonSort)}
        className="border-border bg-field text-foreground rounded-full border px-3 py-1.5 font-normal"
      >
        {OUTBOX_POKEMON_SORTS.map((key) => (
          <option key={key} value={key}>
            {OUTBOX_POKEMON_SORT_LABELS[key]}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * The Outbox / Bulk switch above the heading: links between the two pages, keeping the account or
 * group the page is filtered to.
 */
function OutboxPages({ bulk, scopeId }: { bulk: boolean; scopeId?: string }) {
  const suffix = scopeId ? `/${scopeId}` : "";
  const pages = [
    { label: "Outbox", href: `/outbox${suffix}`, current: !bulk },
    { label: "Bulk", href: `/outbox/bulk${suffix}`, current: bulk },
  ];
  return (
    <nav aria-label="Outbox pages">
      <ul className="border-border flex w-fit overflow-hidden rounded-full border text-sm font-medium">
        {pages.map((p) => (
          <li key={p.label}>
            <Link
              href={p.href}
              aria-current={p.current ? "page" : undefined}
              className={
                "block px-3 py-1.5 transition-colors " +
                (p.current ? "bg-celadon-blue text-on-blue" : "text-foreground hover:bg-highlight")
              }
            >
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The "Lucky with Main:" menu: Highlight (a gold border on the main account's lucky friends) and
 * Show Only (only those accounts), each checked when on. The button turns blue while Show Only
 * filters. `showOnly` is null where it doesn't apply (the page is on one account).
 */
function LuckyWithMainMenu({
  mainName,
  highlight,
  onHighlight,
  showOnly,
  onShowOnly,
}: {
  mainName: string;
  highlight: boolean;
  onHighlight: (on: boolean) => void;
  showOnly: boolean | null;
  onShowOnly: (on: boolean) => void;
}) {
  const item = (label: string, checked: boolean, onChange: (on: boolean) => void, hint: string) => (
    <MenuItem>
      <button
        type="button"
        title={hint}
        onClick={() => onChange(!checked)}
        className="data-focus:bg-highlight flex w-full items-center gap-2 rounded-md px-3 py-2"
      >
        <span className="grid size-4 place-items-center" aria-hidden>
          {checked && <Check size={16} />}
        </span>
        {label}
        {/* Headless UI makes every item a plain menuitem, so the state is read out as text. */}
        {checked && <span className="sr-only"> (on)</span>}
      </button>
    </MenuItem>
  );
  return (
    <Menu>
      <MenuButton
        title={`Accounts that are lucky friends with ${mainName}, your main account`}
        className={
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors " +
          (showOnly
            ? "border-blue-text/40 bg-celadon-blue text-on-blue"
            : "border-border text-foreground hover:bg-highlight")
        }
      >
        Lucky with Main:
        <ChevronDown size={14} aria-hidden />
      </MenuButton>
      <MenuItems
        anchor="bottom start"
        className="border-border bg-surface z-20 mt-1 w-44 rounded-xl border p-1 text-sm shadow-lg outline-none"
      >
        {item("Highlight", highlight, onHighlight, `Gold border on ${mainName}'s lucky friends`)}
        {showOnly !== null &&
          item("Show Only", showOnly, onShowOnly, `Only ${mainName}'s lucky friends`)}
      </MenuItems>
    </Menu>
  );
}
