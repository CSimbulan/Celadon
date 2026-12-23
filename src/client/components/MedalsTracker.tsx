"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Medal as MedalIcon, Plus } from "lucide-react";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { MedalFieldsFragment, MedalsQuery as MedalsData } from "@/gql/graphql";
import {
  CATEGORY_LABELS,
  entryTier,
  isLegacyMedal,
  MEDAL_CATEGORIES,
  NO_ENTRY,
  TIER_INFO,
  type MedalEntry,
} from "@/lib/medals";
import { describeUpdated } from "@/lib/updated";
import { MedalsQuery, SetMedalProgressMutation } from "../operations";
import { medalsHelp } from "../help/medals";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { useAccountsOnlySearch, type SearchItem } from "./AccountSearch";
import { useCheckOffUndo } from "./CheckOffDialog";
import { CheckOffMedalDialog } from "./CheckOffMedalDialog";
import { GroupedRows, TableDragContext, TABLE_NAME_WIDTH, useTableDrag } from "./DraggableRows";
import { LegacyChip, LegacyMedal, MedalPicture, NextTierBar, TierBadge } from "./MedalBadges";
import { formatNumber, MedalDialog } from "./MedalDialog";
import { MedalProgressDialog } from "./MedalProgressDialog";
import { NotesDialog } from "./Notes";
import { NotesName } from "./NotesName";
import { TeamEmblem } from "./TeamChip";
import { groupStripStyle, useGroupInfo } from "./Groups";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import {
  CORNER_DIVIDER,
  HEADER_COLUMN_LINE,
  HEADER_DIVIDER,
  HEADER_HIGHLIGHT,
  NAME_DIVIDER,
  RIGHT_CORNER_DIVIDER,
  RIGHT_COLUMN_DIVIDER,
  useFitHeight,
} from "./TableBox";
import { useSavedView, ViewToggle } from "./ViewToggle";
import { Alert, button, togglePill } from "./ui";

const NONE: never[] = [];

type Account = MedalsData["me"]["accounts"][number];
type Medal = MedalFieldsFragment;

const VIEWS = ["compact", "detailed"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = { compact: "Compact", detailed: "Detailed" };

/** Detailed view's Show Platinum details switch, per device (off: platinum cells show the badge only). */
const PLATINUM_DETAILS = ["off", "on"] as const;

/** Show Rank As, per device: the game's medal picture, or the tier's name on its colored chip. */
const RANK_STYLES = ["image", "text"] as const;
type RankStyle = (typeof RANK_STYLES)[number];
const RANK_STYLE_LABELS: Record<RankStyle, string> = { image: "Image", text: "Text" };

/** Every medal column's width in rem, by view; longer names are cut short (full name on hover). */
const MEDAL_COLUMN_REM: Record<View, number> = { compact: 5.5, detailed: 6.5 };

/** The medal picture's size in each view's cells, in pixels. */
const MEDAL_PICTURE_PX: Record<View, number> = { compact: 40, detailed: 36 };

/**
 * The pinned Platinum column: from `sm` up only. Phones have no room for it beside the account
 * column, so they show the count as "(19)" after the name instead.
 */
const PLATINUM_COLUMN = "hidden w-16 min-w-16 max-w-16 sm:table-cell";

/** The category header row's height; the medal names' row is pinned just under it. */
const CATEGORY_ROW = "h-7";
const UNDER_CATEGORY_ROW = "top-7";

/**
 * A category's first column's left line, drawn by the cells (an inset shadow) rather than a table
 * border: a border stays behind the pinned header when it scrolls, letting the rows show through,
 * and the first category has none (the account column's own edge is its line).
 */
const COLUMN_LINE = "shadow-[inset_1px_0_0_var(--border)]";

/**
 * Above this many cells (rows × medals), a row far from view draws one empty cell until it's
 * scrolled near (300 accounts × 72 medals drew 120k elements and took ~8 s).
 */
export const MEDAL_EAGER_CELLS = 60 * 60;

/** A not-yet-drawn row's height in each view, close to a drawn one's. */
const ROW_PX: Record<View, number> = { compact: 57, detailed: 77 };

/**
 * Each account's entries by medal, worked out once per account object (Apollo gives an account a
 * new object when its progress changes, so this never goes stale).
 */
const entryMaps = new WeakMap<Account, Map<string, MedalEntry>>();

/** An account's entry on a medal: its count, or only a tier, or neither. */
function entryOf(account: Account, medal: Medal): MedalEntry {
  let entries = entryMaps.get(account);
  if (!entries) {
    entries = new Map(
      account.medalProgress.map((p) => [
        p.medalKey,
        { progress: p.progress ?? null, tier: p.tier ?? null },
      ]),
    );
    entryMaps.set(account, entries);
  }
  return entries.get(medal.id) ?? NO_ENTRY;
}

/** When an account's entry on a medal was last saved, or null when it has none. */
const updatedAtOf = (account: Account, medal: Medal) =>
  account.medalProgress.find((p) => p.medalKey === medal.id)?.updatedAt ?? null;

const tierFor = (account: Account, medal: Medal) =>
  entryTier(medal.targets, entryOf(account, medal));

/** Each account's platinum count, worked out once per account object and medal list. */
const platinumCounts = new WeakMap<Account, { medals: readonly Medal[]; count: number }>();

/** How many of the medals the account has at Platinum (the pinned last column, and the sort). */
function platinumCount(account: Account, medals: readonly Medal[]): number {
  const known = platinumCounts.get(account);
  if (known?.medals === medals) return known.count;
  const count = medals.filter((m) => tierFor(account, m) === "PLATINUM").length;
  platinumCounts.set(account, { medals, count });
  return count;
}

/** "Not Platinum Yet": medals some account hasn't finished. */
const unfinished = (medal: Medal, accounts: readonly Account[]) =>
  accounts.some((a) => tierFor(a, medal) !== "PLATINUM");

type CellsProps = {
  account: Account;
  columns: readonly Medal[];
  view: View;
  platinumDetails: (typeof PLATINUM_DETAILS)[number];
  rankStyle: RankStyle;
  /** Wait to draw until the row is near view (big tables, see MEDAL_EAGER_CELLS). */
  lazy: boolean;
  /** The box that scrolls the table. */
  root: RefObject<HTMLDivElement | null>;
  onOpen: (accountId: string, medalId: string) => void;
};

/**
 * One account's cells. Memoized, so hovering a column or opening a cell doesn't redraw every row;
 * the hovered column's highlight is a style rule on `data-medal-col` instead.
 */
const MedalCells = memo(function MedalCells({
  account,
  columns,
  view,
  platinumDetails,
  rankStyle,
  lazy,
  root,
  onOpen,
}: CellsProps) {
  const [near, setNear] = useState(!lazy);
  const placeholder = useRef<HTMLTableCellElement>(null);
  const waiting = lazy && !near;
  useEffect(() => {
    const el = placeholder.current;
    if (!waiting || !el) return;
    const observer = new IntersectionObserver(
      (seen) => {
        if (seen.some((e) => e.isIntersecting)) setNear(true);
      },
      { root: root.current, rootMargin: "800px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [waiting, root]);

  if (waiting) {
    return <td ref={placeholder} colSpan={columns.length} style={{ height: ROW_PX[view] }} />;
  }
  return columns.map((medal, i) => {
    const firstOfCategory = i === 0 || columns[i - 1]!.category !== medal.category;
    const { progress } = entryOf(account, medal);
    const tier = tierFor(account, medal);
    // Legacy 50's count is the level on it: always just its picture.
    const legacy = isLegacyMedal(medal.id);
    // The badge only: Compact, a medal with no count (only a tier, or nothing yet), and platinum
    // medals in Detailed unless their details are asked for.
    const badgeOnly =
      legacy ||
      view === "compact" ||
      progress == null ||
      (platinumDetails === "off" && tier === "PLATINUM");
    const rank = legacy ? (
      rankStyle === "image" ? (
        <LegacyMedal level={progress} size={MEDAL_PICTURE_PX[view]} />
      ) : (
        <LegacyChip level={progress} />
      )
    ) : rankStyle === "image" ? (
      <MedalPicture medalKey={medal.id} tier={tier} size={MEDAL_PICTURE_PX[view]} />
    ) : (
      <TierBadge tier={tier} />
    );
    const width = `${MEDAL_COLUMN_REM[view]}rem`;
    const summary = `${medal.name} for ${account.name}: ${
      legacy
        ? progress
          ? `level ${progress}`
          : "doesn't have it"
        : progress != null
          ? formatNumber(progress)
          : tier
            ? `${TIER_INFO[tier].label}, no count`
            : "none yet"
    }`;
    return (
      <td
        key={medal.id}
        data-medal-col={i}
        style={{ width, minWidth: width, maxWidth: width }}
        className={`p-0.5 align-middle ${firstOfCategory && i > 0 ? COLUMN_LINE : ""}`}
      >
        <button
          type="button"
          aria-label={`${medal.name} for ${account.name}`}
          aria-haspopup="dialog"
          title={summary}
          // When it was saved goes on the hover text as it's hovered, so it's never stale.
          onMouseEnter={(e) => {
            const at = updatedAtOf(account, medal);
            e.currentTarget.title = at ? `${summary}\n${describeUpdated(at)}` : summary;
          }}
          onClick={() => onOpen(account.id, medal.id)}
          className={
            "hover:bg-highlight flex w-full rounded-md px-1.5 py-1.5 " +
            (badgeOnly ? "items-center justify-center" : "flex-col items-center gap-0.5")
          }
        >
          {badgeOnly ? (
            rank
          ) : (
            <>
              {rank}
              <span className="truncate text-xs tabular-nums">{formatNumber(progress)}</span>
              <NextTierBar targets={medal.targets} progress={progress} size="small" />
            </>
          )}
        </button>
      </td>
    );
  });
});

/**
 * The Medal tracker: accounts (rows, draggable) against medals (columns, grouped by category).
 * Compact cells show the tier reached; Detailed adds the count and a bar to the next tier.
 * Clicking a medal's name checks it off for many accounts (and leads to editing it); clicking a cell
 * opens that account's progress on it.
 * The last column, pinned on the right, counts each account's medals at Platinum.
 * Phones get the same table, scrolling sideways with the account and Platinum columns pinned.
 * With `scopeId` (/medals/<id>, from the side nav) the accounts are that account or group's.
 */
export function MedalsTracker({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(MedalsQuery);
  const [setProgress] = useMutation(SetMedalProgressMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [onlyUnfinished, setOnlyUnfinished] = useState(false);
  const [editing, setEditing] = useState<{ medal: Medal | null } | null>(null);
  /** The medal being checked off for many accounts. */
  const [checkingOff, setCheckingOff] = useState<string | null>(null);
  const undo = useCheckOffUndo(setProblem);
  const [cell, setCell] = useState<{ accountId: string; medalId: string } | null>(null);
  /** The medal whose header is hovered: its whole column lights up. */
  const [hoveredMedal, setHoveredMedal] = useState<string | null>(null);
  const [view, setView] = useSavedView("celadon.medalsView", VIEWS, "detailed");
  const [platinumDetails, setPlatinumDetails] = useSavedView(
    "celadon.medalsPlatinumDetails",
    PLATINUM_DETAILS,
    "off",
  );
  const [rankStyle, setRankStyle] = useSavedView("celadon.medalsRankStyle", RANK_STYLES, "image");
  const boxRef = useRef<HTMLDivElement>(null);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("medals", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const { sorted, sort, sortBy } = usePageSort(pageScope.shown, {
    page: "medals",
    ownLabel: "Medal Order",
    ownByDefault: false,
    extraLabel: "Platinum Medals",
    extraOf: (a) => platinumCount(a, me?.medals ?? NONE),
    groupInfo,
  });
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const medals = me?.medals ?? NONE;
  const items = new Map<string, SearchItem>(
    medals.map((m) => [
      m.id,
      { id: m.id, label: m.name, text: [m.name, m.description, CATEGORY_LABELS[m.category]] },
    ]),
  );
  // Like the Wishlist: account, group and team chips pick the accounts, medal and text chips the
  // medals, and an account shows when it's picked or one of its medals matches.
  const search = useAccountsOnlySearch({
    accounts: pageScope.shown,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    placeholder: "Account, group, team, medal or code",
    items: [...items.values()],
    itemLabel: "Medal",
    itemIcon: <MedalIcon size={13} aria-hidden className="text-muted shrink-0" />,
  });
  const medalMatches = (a: Account, m: Medal) => search.matchesItem(a, items.get(m.id)!);
  const drag = useTableDrag(
    sorted.filter(
      (a) =>
        search.matchesAccount(a) &&
        (!search.searchesItems ||
          search.pickedAccounts.has(a.id) ||
          medals.some((m) => medalMatches(a, m))),
    ),
    {
      disabled: search.filtering || pageScope.single,
      groups: groupInfo,
      tab: "MEDALS",
      ownOrder: sort.key === "own",
      onUseOwnOrder: () => sortBy.onChange({ key: "own", dir: "asc" }),
      onProblem: setProblem,
    },
  );
  const accounts = drag.settled;
  const notesAccount = sorted.find((a) => a.id === notesFor) ?? null;
  const shown = medals.filter(
    (m) =>
      accounts.length > 0 &&
      (!search.searchesItems || accounts.some((a) => medalMatches(a, m))) &&
      (!onlyUnfinished || unfinished(m, accounts)),
  );
  const groups = MEDAL_CATEGORIES.map((c) => ({
    category: c,
    medals: shown.filter((m) => m.category === c),
  })).filter((g) => g.medals.length > 0);
  const columnKey = groups.flatMap((g) => g.medals.map((m) => m.id)).join(" ");
  // The same array while the same medals are shown, so rows' cells aren't redrawn needlessly.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- columnKey stands for groups
  const columns = useMemo(() => groups.flatMap((g) => g.medals), [columnKey, medals]);
  const lazyRows = accounts.length * columns.length > MEDAL_EAGER_CELLS;
  const hoveredCol = hoveredMedal ? columns.findIndex((m) => m.id === hoveredMedal) : -1;
  const openCell = useCallback(
    (accountId: string, medalId: string) => setCell({ accountId, medalId }),
    [],
  );
  const boxHeight = useFitHeight(boxRef, columns.length > 0);

  const cellAccount = cell && accounts.find((a) => a.id === cell.accountId);
  const cellMedal = cell && medals.find((m) => m.id === cell.medalId);
  const checkOffMedal = medals.find((m) => m.id === checkingOff);
  const columnWidth = `${MEDAL_COLUMN_REM[view]}rem`;
  const columnStyle = { width: columnWidth, minWidth: columnWidth, maxWidth: columnWidth };

  /** Save a count (its tier follows), or only a tier; neither clears the entry. */
  function save(account: Account, medal: Medal, entry: MedalEntry) {
    const others = account.medalProgress.filter((p) => p.medalKey !== medal.id);
    const now = new Date().toISOString();
    setProblem(null);
    // Undoing a check-off now could overwrite this.
    undo.withdraw();
    setProgress({
      variables: { accountId: account.id, medalKey: medal.id, ...entry },
      optimisticResponse: {
        setMedalProgress: {
          __typename: "GoAccount",
          id: account.id,
          medalsUpdatedAt: now,
          medalProgress:
            entry.progress || entry.tier
              ? [
                  ...others,
                  {
                    __typename: "MedalProgress",
                    id: `${account.id}:${medal.id}`,
                    medalKey: medal.id,
                    progress: entry.progress || null,
                    tier: entry.progress ? null : entry.tier,
                    updatedAt: now,
                  },
                ]
              : others,
        },
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't save ${account.name}'s ${medal.name}: ${err.message}`),
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={medalsHelp}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Medals</h1>
            <p className="text-muted mt-1 text-sm">
              Click a medal&apos;s name to check it off for many accounts or edit it, or a cell to
              set one account&apos;s progress.
            </p>
          </div>
          {me && (
            <button
              type="button"
              className={button.save}
              onClick={() => setEditing({ medal: null })}
            >
              <Plus size={16} aria-hidden />
              Add Medal
            </button>
          )}
        </div>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the medals: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the medals" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && sorted.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">Medal progress is kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-pressed={onlyUnfinished}
              onClick={() => setOnlyUnfinished((v) => !v)}
              className={
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
                (onlyUnfinished ? togglePill.on : togglePill.off)
              }
            >
              Not Platinum Yet
            </button>
            <ViewToggle views={VIEWS} labels={VIEW_LABELS} value={view} onChange={setView} />
            {view === "detailed" && (
              <label className="flex items-center gap-2 text-sm whitespace-nowrap">
                <input
                  type="checkbox"
                  role="switch"
                  checked={platinumDetails === "on"}
                  onChange={(e) => setPlatinumDetails(e.target.checked ? "on" : "off")}
                  className="size-4"
                />
                Show Platinum details
              </label>
            )}
            <label className="flex items-center gap-2 text-sm font-medium">
              Show Rank As
              <select
                value={rankStyle}
                onChange={(e) => setRankStyle(e.target.value as RankStyle)}
                className="border-border bg-field text-foreground hover:bg-highlight rounded-full border px-3 py-1.5 font-normal transition-colors"
              >
                {RANK_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {RANK_STYLE_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            {!pageScope.single && <SortBy {...sortBy} />}
            {!pageScope.scoped && bulk.toggle}
          </div>

          {columns.length === 0 ? (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          ) : (
            // Scrolls both ways inside a box that ends on screen, so the header rows, the account
            // column and the sideways scrollbar stay in view.
            <div
              ref={boxRef}
              className="border-border bg-surface relative w-fit max-w-full overflow-auto rounded-xl border"
              style={{ maxHeight: boxHeight }}
            >
              {hoveredCol >= 0 && (
                <style>{`[data-medal-col="${hoveredCol}"]{background-color:var(--color-highlight)}`}</style>
              )}
              <TableDragContext drag={drag}>
                <table className="border-collapse text-sm">
                  <thead>
                    <tr>
                      <th
                        rowSpan={2}
                        className={`bg-surface sticky top-0 left-0 z-[3] ${CORNER_DIVIDER}`}
                      >
                        <span className="sr-only">Account</span>
                      </th>
                      {groups.map(({ category, medals }, g) => (
                        <th
                          key={category}
                          scope="colgroup"
                          colSpan={medals.length}
                          className={`bg-surface sticky top-0 z-[2] p-0 text-left ${CATEGORY_ROW} ${g > 0 ? COLUMN_LINE : ""}`}
                        >
                          <span className="text-muted block truncate px-2 text-xs font-semibold tracking-wide uppercase">
                            {CATEGORY_LABELS[category]}
                          </span>
                        </th>
                      ))}
                      <th
                        rowSpan={2}
                        scope="col"
                        title="How many medals each account has at Platinum"
                        className={`bg-surface sticky top-0 right-0 z-[3] px-1 align-bottom text-xs font-semibold ${PLATINUM_COLUMN} ${RIGHT_CORNER_DIVIDER}`}
                      >
                        <span className="block py-2 text-center">Platinum</span>
                      </th>
                    </tr>
                    <tr>
                      {groups.map(({ medals }, g) =>
                        medals.map((medal, i) => (
                          <th
                            key={medal.id}
                            scope="col"
                            style={columnStyle}
                            onMouseEnter={() => setHoveredMedal(medal.id)}
                            onMouseLeave={() => setHoveredMedal(null)}
                            className={`sticky z-[2] p-0 ${UNDER_CATEGORY_ROW} ${i === 0 && g > 0 ? HEADER_COLUMN_LINE : HEADER_DIVIDER} ${hoveredMedal === medal.id ? HEADER_HIGHLIGHT : "bg-surface"}`}
                          >
                            <button
                              type="button"
                              aria-label={`Check Off ${medal.name}`}
                              aria-haspopup="dialog"
                              title={`${medal.name}: ${medal.description}`}
                              onClick={() => setCheckingOff(medal.id)}
                              className="block w-full truncate px-2 py-2 text-center text-xs font-semibold"
                            >
                              {medal.name}
                            </button>
                          </th>
                        )),
                      )}
                    </tr>
                  </thead>
                  <GroupedRows
                    drag={drag}
                    colSpan={columns.length + 2}
                    renderRow={(account, row) => (
                      <tr ref={row.setNode} style={row.style} className="border-border border-t">
                        <th
                          scope="row"
                          style={groupStripStyle(
                            infoOf(account),
                            "left",
                            "inset -1px 0 0 var(--border)",
                          )}
                          className={`${row.cellBg} sticky left-0 z-[1] px-2 py-1.5 text-left font-medium whitespace-nowrap sm:px-3 ${NAME_DIVIDER}`}
                        >
                          {/* A fixed width (TABLE_NAME_WIDTH), so every name cell matches. */}
                          <span className={`flex items-center gap-2 ${TABLE_NAME_WIDTH}`}>
                            {row.grip}
                            <TeamEmblem team={account.team} outline="white" />
                            {/* Phones: the Platinum count right after the name (the name truncates first). */}
                            <span className="flex min-w-0 flex-1 items-center gap-1">
                              <NotesName
                                name={account.name}
                                open={
                                  account.notes.filter((n) => n.tab === "MEDALS" && !n.done).length
                                }
                                label="Medal"
                                onOpen={() => setNotesFor(account.id)}
                                hint={() => `Medals: ${describeUpdated(account.medalsUpdatedAt)}`}
                              />
                              <span
                                className="text-muted shrink-0 text-xs tabular-nums sm:hidden"
                                title={`${platinumCount(account, medals)} of ${medals.length} medals at Platinum`}
                              >
                                ({platinumCount(account, medals)})
                              </span>
                            </span>
                          </span>
                        </th>
                        <MedalCells
                          account={account}
                          columns={columns}
                          view={view}
                          platinumDetails={platinumDetails}
                          rankStyle={rankStyle}
                          lazy={lazyRows}
                          root={boxRef}
                          onOpen={openCell}
                        />
                        <td
                          title={`${account.name}: ${platinumCount(account, medals)} of ${medals.length} medals at Platinum`}
                          className={`${row.cellBg} sticky right-0 z-[1] px-1 text-center align-middle tabular-nums ${PLATINUM_COLUMN} ${RIGHT_COLUMN_DIVIDER}`}
                        >
                          <span className="block font-semibold">
                            {platinumCount(account, medals)}
                          </span>
                          <span className="text-muted block text-xs">of {medals.length}</span>
                        </td>
                      </tr>
                    )}
                  />
                </table>
              </TableDragContext>
            </div>
          )}
        </>
      ) : null}

      {checkOffMedal && (
        <CheckOffMedalDialog
          medal={checkOffMedal}
          accounts={drag.runs.flatMap((run) => run.accounts)}
          entryOf={entryOf}
          pictures={rankStyle === "image"}
          onEdit={() => {
            setCheckingOff(null);
            setEditing({ medal: checkOffMedal });
          }}
          onCheckedOff={undo.offer}
          onClose={() => setCheckingOff(null)}
        />
      )}
      {undo.bar}
      <MedalDialog
        open={!!editing}
        medal={editing?.medal ?? null}
        onClose={() => setEditing(null)}
      />
      <MedalProgressDialog
        target={
          cellAccount && cellMedal
            ? {
                account: cellAccount,
                medal: cellMedal,
                entry: entryOf(cellAccount, cellMedal),
                updatedAt: updatedAtOf(cellAccount, cellMedal),
              }
            : null
        }
        pictures={rankStyle === "image"}
        onClose={() => setCell(null)}
        onSave={(entry) => cellAccount && cellMedal && save(cellAccount, cellMedal, entry)}
      />
      <NotesDialog account={notesAccount} tab="MEDALS" onClose={() => setNotesFor(null)} />
    </div>
  );
}
