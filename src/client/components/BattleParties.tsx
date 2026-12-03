"use client";

import { useQuery } from "@apollo/client/react";
import { Plus, StickyNote } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { BattlePartiesQuery as BattlePartiesData } from "@/gql/graphql";
import {
  BATTLE_RATINGS,
  needsWork,
  PARTY_MAX,
  PARTY_TYPES,
  partyTypeLabel,
  partyTypeSlug,
  ratingOf,
  type BattleRating,
  type PartyType,
} from "@/lib/battle";
import { levelRank, type Rank } from "@/lib/battle-rank";
import { gameImage, STATUS_ICONS } from "@/lib/game-images";
import { BattlePartiesQuery } from "../operations";
import { BattlePartyDialog, partySummary, type PartyTarget } from "./BattlePartyDialog";
import { NotesDialog } from "./Notes";
import { RatingLetter } from "./RatingLetter";
import { toView } from "./OwnedPokemon";
import { PartyTypeBadge, PokemonAvatar } from "./PokemonBadges";
import { TeamEmblem } from "./TeamChip";
import { groupStripStyle, nameWithGroup, useGroupInfo } from "./Groups";
import { GroupedRows, TableDragContext, useTableDrag } from "./DraggableRows";
import { SortBy, usePageSort } from "./SortBy";
import { Alert, button } from "./ui";

type Account = BattlePartiesData["me"]["accounts"][number];

const NONE: never[] = [];

/** How many of an account's parties are rated S or A. */
const topRatedParties = (account: Account) =>
  account.battleParties.filter((p) => {
    const rating = ratingOf(p.rating);
    return rating === "S" || rating === "A";
  }).length;

/** An account's party for a type, empty and unrated when there's none saved. */
function partyOf(account: Account, type: PartyType): PartyTarget {
  const saved = account.battleParties.find((p) => p.type === type);
  return {
    account,
    type,
    members: saved?.members.map(toView) ?? [],
    rating: saved?.rating ?? null,
    notes: account.notes.filter((n) => n.tab === "BATTLE"),
  };
}

export const ratingLabel = (rating: BattleRating | null) => rating ?? "Not Rated";

/** "Fire party for Ash", the name tests and screen readers use for a party's button. */
const partyName = (p: PartyTarget) => `${partyTypeLabel(p.type)} party for ${p.account.name}`;

/** "2 of 6 Pokémon, S" */
const partyDetails = (p: PartyTarget) =>
  `${p.members.length} of ${PARTY_MAX} Pokémon, ${ratingLabel(p.rating)}`;

/** A rating chip's or cell's border: solid when rated, dashed and muted when not. */
export const ratingBorder = (rating: BattleRating | null) =>
  rating ? "border-border" : "border-dashed border-border text-muted";

/** A rating as shown in a chip: its colored letter, or "Not Rated". */
const ratingContent = (rating: BattleRating | null) =>
  rating ? <RatingLetter rating={rating} className="text-sm" /> : "Not Rated";

/**
 * How the grid shows each party: Party Icons Large (the default; big pictures with rank borders
 * and shiny/shadow/purified badges, scrolling sideways), Party Icons Small (pictures on rank
 * colors, sized to fill the page width) or Compact (only the rank letter).
 */
const VIEWS = ["large", "small", "compact"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = {
  large: "Party Icons Large",
  small: "Party Icons Small",
  compact: "Compact",
};
const VIEW_SHORT_LABELS: Record<View, string> = {
  large: "Large",
  small: "Small",
  compact: "Compact",
};
const VIEW_STORAGE_KEY = "celadon.battleView";

/** The view chosen on this device (kept in localStorage, which can be unavailable). */
function useSavedView(): [View, (view: View) => void] {
  const [view, setView] = useState<View>("large");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      // Read after mounting, so the server render and the first browser render match.
      if ((VIEWS as readonly (string | null)[]).includes(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setView(saved as View);
      }
    } catch {
      // Private window or blocked storage: keep the default.
    }
  }, []);
  const save = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // Not saved; it still applies until the page is reloaded.
    }
  };
  return [view, save];
}

/** A small party icon's background, from its Pokémon's level rank (none for the lowest). */
const ICON_FILL: Record<Rank, string> = {
  gold: "bg-rank-gold",
  purple: "bg-rank-purple",
  blue: "bg-rank-blue",
  orange: "bg-rank-orange",
  plain: "",
};

/** A large party icon's border, from its Pokémon's level rank (transparent for the lowest). */
const ICON_BORDER: Record<Rank, string> = {
  gold: "border-rank-gold",
  purple: "border-rank-purple",
  blue: "border-rank-blue",
  orange: "border-rank-orange",
  plain: "border-transparent",
};

/** A soft black shadow under a party icon's Pokémon (its picture only, not the badges). */
const ICON_SHADOW =
  "grid place-items-center [&>img]:[filter:drop-shadow(1px_2px_2px_rgb(0_0_0/0.55))]";

/** A shiny, shadow or purified badge in a corner of a large party icon. */
function IconBadge({
  icon,
  size,
  className,
}: {
  icon: keyof typeof STATUS_ICONS;
  size: number;
  className: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(STATUS_ICONS[icon], { width: size })}
      alt=""
      width={size}
      height={size}
      className={`absolute object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/**
 * A party's six slots as pictures, empty slots as faint dots, `size` pixels each, three per row
 * (or six, in one row). "fill" (Party Icons Small) puts each picture on its level's rank color;
 * "border" (Party Icons Large) gives it a 3px rank border and its shiny and shadow/purified
 * badges. Hidden from screen readers, like the rest of the cell's look.
 */
function PartyIcons({
  party,
  size,
  perRow = 3,
  look = "fill",
}: {
  party: PartyTarget;
  size: number;
  perRow?: 3 | 6;
  look?: "fill" | "border";
}) {
  const badge = Math.max(10, Math.round(size * 0.32));
  return (
    <span
      aria-hidden
      className={`grid w-fit place-items-center gap-0.5 ${perRow === 6 ? "grid-cols-6" : "grid-cols-3"}`}
    >
      {Array.from({ length: PARTY_MAX }, (_, i) => {
        const m = party.members[i];
        const rank = m ? levelRank(m.level) : "plain";
        return m?.pokemon ? (
          look === "fill" ? (
            <span
              key={i}
              className={`grid place-items-center rounded-md ${ICON_FILL[rank]}`}
              style={{ width: size, height: size }}
            >
              <span className={ICON_SHADOW}>
                <PokemonAvatar pokemon={m.pokemon} size={size} shiny={m.shiny} />
              </span>
            </span>
          ) : (
            <span
              key={i}
              className={`relative grid place-items-center rounded-md border-[3px] ${ICON_BORDER[rank]}`}
              style={{ width: size, height: size }}
            >
              <span className={ICON_SHADOW}>
                <PokemonAvatar pokemon={m.pokemon} size={size - 6} shiny={m.shiny} />
              </span>
              {m.shiny && <IconBadge icon="shiny" size={badge} className="top-0 right-0" />}
              {(m.shadow || m.purified) && (
                <IconBadge
                  icon={m.shadow ? "shadow" : "purified"}
                  size={badge}
                  className="bottom-0 left-0"
                />
              )}
            </span>
          )
        ) : (
          <span
            key={i}
            className={`rounded-full ${m ? "bg-highlight" : "border-border border border-dashed"}`}
            style={{ width: size * 0.6, height: size * 0.6, margin: size * 0.2 }}
          />
        );
      })}
    </span>
  );
}

/** Account names longer than this are cut short in the grid ("Professor Oak J..."); 8 in Small. */
const NAME_MAX = 15;

/**
 * An account's name in the grid, cut to `max` letters (NAME_MAX unless given) plus "..."; the
 * full name shows on hover.
 */
function AccountName({ name, max = NAME_MAX }: { name: string; max?: number }) {
  const chars = Array.from(name);
  if (chars.length <= max) return <span>{name}</span>;
  return (
    <span title={name}>
      <span aria-hidden>{chars.slice(0, max).join("")}...</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}

/**
 * The account column's right edge: a 1px line drawn as an inset shadow, because a sticky cell's own
 * border is left behind when the table scrolls (border-collapse).
 */
const NAME_DIVIDER = "shadow-[inset_-1px_0_0_var(--border)]";

/** The header row's bottom line, drawn the same way so it stays with the pinned header. */
const HEADER_DIVIDER = "shadow-[inset_0_-1px_0_var(--border)]";

/** The top-left corner cell: both lines (right and bottom). */
const CORNER_DIVIDER = "shadow-[inset_-1px_-1px_0_var(--border)]";

/**
 * A hovered header's light blue (--highlight), laid over the surface color so it stays solid: the
 * pinned headers sit over cells scrolling under them, and dark mode's highlight is see-through.
 */
const HEADER_HIGHLIGHT =
  "[background:linear-gradient(var(--highlight),var(--highlight)),var(--surface)]";

/** The fitted icon size (Party Icons Small): smallest it goes (it scrolls below that) and largest. */
const ICON_MIN = 18;
const ICON_MAX = 56;

/**
 * A party icons cell's box for icons `icon` pixels wide: three across with 2px gaps, 2px padding and
 * a 1px border each side; the letter (20px from 28px icons, else 16px) above two rows.
 */
function detailedCellSize(icon: number) {
  const letter = icon >= 28 ? 20 : 16;
  return { width: 3 * icon + 10, height: letter + 2 + 2 * icon + 2 + 10 };
}

/**
 * The icon size that makes the Party Icons Small table fill `box`'s width: what's left beside the name
 * column, split across the party columns (each cell also has 1px padding each side). Measured
 * again when either changes size.
 */
function useFitIconSize(
  box: RefObject<HTMLElement | null>,
  nameCol: RefObject<HTMLElement | null>,
  active: boolean,
): number {
  const [icon, setIcon] = useState(ICON_MIN);
  useEffect(() => {
    const el = box.current;
    if (!active || !el) return;
    const measure = () => {
      const free = el.clientWidth - 2 - (nameCol.current?.offsetWidth ?? 0);
      const perColumn = free / PARTY_TYPES.length;
      const fit = Math.floor((perColumn - 2 - 10) / 3);
      setIcon(Math.max(ICON_MIN, Math.min(ICON_MAX, fit)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (nameCol.current) observer.observe(nameCol.current);
    return () => observer.disconnect();
  }, [box, nameCol, active]);
  return icon;
}

/**
 * The tallest the grid's scrolling box can be and still end on screen when the page is at the
 * top: the window height less where the box starts (and a little room), at least 320px. Measured
 * again when the window or anything above the box changes size (the controls wrap, say).
 */
function useFitHeight(box: RefObject<HTMLElement | null>, active: boolean): number | undefined {
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = box.current;
    if (!active || !el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(320, Math.floor(window.innerHeight - top - 24)));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, [box, active]);
  return height;
}

/**
 * Battle Parties: for each account, its best attackers of each of the 18 types plus a Generic party
 * (any type), rated by hand.
 * Wider screens show a heatmap of accounts against types: each cell shows the party's six Pokémon
 * and its rank (S to D), large (the default) or small, or in Compact only the rank (see VIEWS).
 * Phones show one account's 19 parties. Tapping a party opens its editor. "Needs Work Only" (C, D and
 * unrated) fades (grid) or hides (list) the rest.
 */
export function BattleParties() {
  const { data, loading, error } = useQuery(BattlePartiesQuery);
  const [editing, setEditing] = useState<{ accountId: string; type: PartyType } | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onlyNeedsWork, setOnlyNeedsWork] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [view, setView] = useSavedView();
  // The row (account) or column (party type) whose header is hovered, lit up across the grid.
  const [hovered, setHovered] = useState<{ row?: string; col?: PartyType } | null>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const nameColRef = useRef<HTMLTableCellElement>(null);
  const gridBoxRef = useRef<HTMLDivElement>(null);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const { sorted, sort, sortBy } = usePageSort(me?.accounts ?? NONE, {
    page: "battle",
    ownLabel: "Battle Order",
    extraLabel: "Top-Rated Parties",
    extraOf: topRatedParties,
    groupInfo,
  });
  const drag = useTableDrag(sorted, {
    groups: groupInfo,
    tab: "BATTLE",
    ownOrder: sort.key === "own",
    onUseOwnOrder: () => sortBy.onChange({ key: "own", dir: "asc" }),
    onProblem: setProblem,
  });
  const accounts = drag.settled;
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const fitted = useFitIconSize(fitRef, nameColRef, view !== "compact" && accounts.length > 0);
  // Party Icons Large doubles the size that fills the page, so its table scrolls sideways.
  const iconSize = view === "large" ? fitted * 2 : fitted;
  const iconLook = view === "large" ? "border" : "fill";
  const gridHeight = useFitHeight(gridBoxRef, accounts.length > 0);
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0];
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;
  const editingAccount = editing && accounts.find((a) => a.id === editing.accountId);
  const target = editingAccount ? partyOf(editingAccount, editing.type) : null;

  const allParties = accounts.flatMap((a) => PARTY_TYPES.map((t) => partyOf(a, t)));
  const needingWork = allParties.filter((p) => needsWork(p.rating)).length;

  const notesButton = (account: Account) => {
    const open = account.notes.filter(
      (n) => n.tab === "BATTLE" && !n.done && !n.ownedPokemonId,
    ).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Battle notes for ${account.name}${open ? ` (${open} open)` : ""}`}
        className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
      >
        <StickyNote size={15} aria-hidden />
        {open > 0 && <span className="text-foreground text-xs font-semibold">{open}</span>}
      </button>
    );
  };

  const teamEmblem = (account: Account) => <TeamEmblem team={account.team} />;

  const open = (p: PartyTarget) => setEditing({ accountId: p.account.id, type: p.type });

  /** A type's badge as a link to that type's parties, one card per account. */
  const typeLink = (type: PartyType) => (
    <Link
      href={`/battle/${partyTypeSlug(type)}`}
      aria-label={`Compare ${partyTypeLabel(type)} parties`}
      title={`Compare ${partyTypeLabel(type)} parties`}
      className="inline-block rounded ring-offset-1 hover:ring-2 hover:ring-foreground/40"
    >
      <PartyTypeBadge type={type} size={22} />
    </Link>
  );

  /**
   * A column header as one big link to that type's page: the whole cell is clickable, and on
   * hover the column lights up (see hovered) and the badge grows a little.
   */
  const columnLink = (type: PartyType) => (
    <Link
      href={`/battle/${partyTypeSlug(type)}`}
      aria-label={`Compare ${partyTypeLabel(type)} parties`}
      title={`Compare ${partyTypeLabel(type)} parties`}
      className="group focus-visible:outline-foreground flex w-full justify-center px-0.5 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2"
    >
      <span className="transition-transform group-hover:scale-125 group-focus-visible:scale-125">
        <PartyTypeBadge type={type} size={22} />
      </span>
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Battle Parties</h1>
        <p className="text-muted mx-auto mt-1 max-w-2xl text-sm">
          Your best attackers of each type, plus a Generic party of any type, per account. Tap a
          party to change it and rate it, or a type to compare every account&apos;s party for it.
        </p>
      </div>

      {error && <Alert tone="error">Couldn&apos;t load the parties: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the parties…
        </div>
      ) : me && accounts.length === 0 ? (
        <div className="border-border mx-auto flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">
            Battle parties are kept per account, one for each type plus a Generic one.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
        </div>
      ) : me ? (
        <>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
            <SortBy {...sortBy} />
            <p className="text-sm" role="status">
              <span className="font-semibold">{needingWork}</span> of {allParties.length}{" "}
              {allParties.length === 1 ? "party needs" : "parties need"} work
            </p>
            <button
              type="button"
              aria-pressed={onlyNeedsWork}
              onClick={() => setOnlyNeedsWork((v) => !v)}
              className={
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
                (onlyNeedsWork
                  ? "border-blue-text/40 bg-celadon-blue text-on-blue"
                  : "border-border text-foreground hover:bg-highlight")
              }
            >
              Needs Work Only
            </button>
            <div
              role="group"
              aria-label="View"
              className="border-border flex overflow-hidden rounded-full border text-sm font-medium"
            >
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  aria-label={VIEW_LABELS[v]}
                  onClick={() => setView(v)}
                  className={
                    "px-3 py-1.5 transition-colors " +
                    (view === v
                      ? "bg-celadon-blue text-on-blue"
                      : "text-foreground hover:bg-highlight")
                  }
                >
                  {/* Phones show the short names, so the switch stays on one line. */}
                  <span className="sm:hidden">{VIEW_SHORT_LABELS[v]}</span>
                  <span className="hidden sm:inline">{VIEW_LABELS[v]}</span>
                </button>
              ))}
            </div>
            <ul
              className="flex flex-wrap items-center justify-center gap-2 text-xs"
              aria-label="Ratings"
            >
              {[null, ...BATTLE_RATINGS].map((r) => (
                <li
                  key={r ?? "none"}
                  className={`rounded-full border px-2 py-0.5 font-medium ${ratingBorder(r)}`}
                >
                  {ratingContent(r)}
                </li>
              ))}
            </ul>
          </div>

          {/* Wider screens: accounts against types. The outer box is the full width the table may
              fill; the party icons views size their icons from it. */}
          <div ref={fitRef} className="hidden md:block">
            {/* Scrolls both ways inside a box that ends on screen (useFitHeight), so the header row,
                the account column and the sideways scrollbar all stay in view. */}
            <div
              ref={gridBoxRef}
              className="border-border bg-surface mx-auto w-fit max-w-full overflow-auto rounded-xl border"
              style={{ maxHeight: gridHeight }}
            >
              <TableDragContext drag={drag}>
                <table className="border-collapse text-sm">
                  <thead>
                    <tr>
                      <th
                        ref={nameColRef}
                        className={`bg-surface sticky top-0 left-0 z-[3] ${CORNER_DIVIDER}`}
                      />
                      {PARTY_TYPES.map((type) => (
                        <th
                          key={type}
                          scope="col"
                          onMouseEnter={() => setHovered({ col: type })}
                          onMouseLeave={() => setHovered(null)}
                          className={`sticky top-0 z-[2] p-0 text-center ${HEADER_DIVIDER} ${hovered?.col === type ? HEADER_HIGHLIGHT : "bg-surface"}`}
                        >
                          {columnLink(type)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <GroupedRows
                    drag={drag}
                    colSpan={PARTY_TYPES.length + 1}
                    renderRow={(account, row) => (
                      <tr ref={row.setNode} style={row.style} className="border-border border-t">
                        <th
                          scope="row"
                          onMouseEnter={() => setHovered({ row: account.id })}
                          onMouseLeave={() => setHovered(null)}
                          style={groupStripStyle(
                            infoOf(account),
                            "left",
                            "inset -1px 0 0 var(--border)",
                          )}
                          className={`sticky left-0 z-[1] py-1.5 pr-8 pl-3 text-left font-medium whitespace-nowrap ${NAME_DIVIDER} ${hovered?.row === account.id ? HEADER_HIGHLIGHT : row.cellBg}`}
                        >
                          {view !== "compact" ? (
                            // The party icons views have tall cells: the notes go under the name.
                            <span className="flex items-center gap-2">
                              {row.grip}
                              {teamEmblem(account)}
                              <span className="flex flex-col items-start">
                                <AccountName
                                  name={account.name}
                                  max={view === "small" ? 8 : NAME_MAX}
                                />
                                <span className="-ml-1.5">{notesButton(account)}</span>
                              </span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-2">
                              {row.grip}
                              {teamEmblem(account)}
                              <AccountName name={account.name} />
                              {notesButton(account)}
                            </span>
                          )}
                        </th>
                        {PARTY_TYPES.map((type) => {
                          const party = partyOf(account, type);
                          const faded = onlyNeedsWork && !needsWork(party.rating);
                          const empty = party.members.length === 0 && !party.rating;
                          const letter = party.rating ? (
                            <RatingLetter
                              rating={party.rating}
                              className={
                                view === "compact"
                                  ? "text-xl"
                                  : iconSize >= 28
                                    ? "text-xl leading-none"
                                    : "text-base leading-none"
                              }
                            />
                          ) : (
                            <span aria-hidden className="leading-none">
                              –
                            </span>
                          );
                          return (
                            <td
                              key={type}
                              className={`px-px py-1.5 text-center ${hovered?.row === account.id || hovered?.col === type ? "bg-highlight" : ""}`}
                            >
                              <button
                                type="button"
                                aria-label={partyName(party)}
                                title={`${partyName(party)}: ${partyDetails(party)}${party.members.length ? `\n${partySummary(party.members)}` : ""}`}
                                onClick={() => open(party)}
                                className={`hover:bg-highlight mx-auto rounded-lg border text-sm font-semibold transition-opacity ${
                                  view !== "compact"
                                    ? "flex flex-col items-center justify-center gap-0.5 px-0.5 py-1"
                                    : "grid size-10 place-items-center"
                                } ${ratingBorder(party.rating)} ${faded ? "opacity-25 hover:opacity-100" : ""}`}
                                style={view !== "compact" ? detailedCellSize(iconSize) : undefined}
                              >
                                {empty ? (
                                  <Plus size={14} aria-hidden />
                                ) : view !== "compact" ? (
                                  <>
                                    {letter}
                                    <PartyIcons party={party} size={iconSize} look={iconLook} />
                                  </>
                                ) : (
                                  letter
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    )}
                  />
                </table>
              </TableDragContext>
            </div>
          </div>

          {/* Phones: one account's 19 parties. */}
          {selected && (
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-end gap-2">
                <div className="flex flex-1 flex-col gap-1">
                  <label htmlFor="battle-account" className="text-sm font-medium">
                    Account
                  </label>
                  <select
                    id="battle-account"
                    value={selected.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="border-border bg-surface rounded-lg border px-3 py-2.5 text-base"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {nameWithGroup(a.name, infoOf(a))}
                      </option>
                    ))}
                  </select>
                </div>
                {notesButton(selected)}
              </div>
              <div className="flex flex-col gap-1.5 text-center">
                <p className="text-sm font-medium">Compare Accounts</p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {PARTY_TYPES.map((type) => (
                    <span key={type}>{typeLink(type)}</span>
                  ))}
                </div>
              </div>
              <ul className="border-border bg-surface divide-border divide-y rounded-xl border">
                {PARTY_TYPES.map((type) => partyOf(selected, type))
                  .filter((p) => !onlyNeedsWork || needsWork(p.rating))
                  .map((party) => {
                    return (
                      <li key={party.type}>
                        <button
                          type="button"
                          aria-label={partyName(party)}
                          onClick={() => open(party)}
                          className="hover:bg-highlight flex w-full items-center gap-3 px-3 py-2.5 text-left"
                        >
                          <span className="w-20 shrink-0">
                            <PartyTypeBadge type={party.type} label />
                          </span>
                          {view !== "compact" && party.members.length > 0 ? (
                            <span className="min-w-0 flex-1">
                              {view === "large" ? (
                                <PartyIcons party={party} size={40} look="border" />
                              ) : (
                                <PartyIcons party={party} size={24} perRow={6} />
                              )}
                            </span>
                          ) : (
                            <span className="text-muted min-w-0 flex-1 truncate text-sm">
                              {party.members.length > 0 ? partySummary(party.members) : "Empty"}
                            </span>
                          )}
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${ratingBorder(party.rating)}`}
                          >
                            {ratingContent(party.rating)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          )}
        </>
      ) : null}

      <BattlePartyDialog target={target} onClose={() => setEditing(null)} />
      <NotesDialog account={notesAccount} tab="BATTLE" onClose={() => setNotesFor(null)} />
    </div>
  );
}
