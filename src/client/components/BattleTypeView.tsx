"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery } from "@apollo/client/react";
import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import type { BattlePartiesQuery as BattlePartiesData } from "@/gql/graphql";
import {
  PARTY_MAX,
  PARTY_TYPES,
  partyTypeLabel,
  partyTypeSlug,
  BATTLE_RATINGS,
  ratingOf,
  type PartyType,
} from "@/lib/battle";
import { ivPercent, ivRank, levelRank, percentRank, type Rank } from "@/lib/battle-rank";
import { gameImage, STATUS_ICONS } from "@/lib/game-images";
import { locationCardLabel, locationCardUrl } from "@/lib/location-cards";
import { MOVE_TYPES } from "@/lib/move-types";
import { BattlePartiesQuery, SetBattlePartyMutation } from "../operations";
import { BattlePartyDialog, type PartyTarget } from "./BattlePartyDialog";
import { baseName, moveLabel, toInput, toView, type OwnedPokemonView } from "./OwnedPokemon";
import { PartyTypeBadge, PokemonAvatar, TypeBadge } from "./PokemonBadges";
import { workedOutCp } from "./OwnedPokemonDetails";
import {
  GroupedAccountList,
  GroupFilterBar,
  isGroupFilterOn,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
  type CardSortable,
} from "./Groups";
import { PokemonDetailsDialog } from "./PokemonDetailsDialog";
import { SortBy, usePageSort } from "./SortBy";
import { RatingLetter } from "./RatingLetter";
import { BANNER_INK, TeamBanner } from "./TeamBanner";
import { TeamEmblem } from "./TeamChip";
import { Alert, button, CeladonGradient } from "./ui";

type Account = BattlePartiesData["me"]["accounts"][number];

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the page.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };

const NONE: never[] = [];

/** The party's rank as a number to sort by: S highest, unrated 0. */
function rankValue(account: Account, type: PartyType) {
  const rating = ratingOf(account.battleParties.find((p) => p.type === type)?.rating);
  return rating ? BATTLE_RATINGS.length - BATTLE_RATINGS.indexOf(rating) : 0;
}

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

/**
 * One type's parties across every account (/battle/fire): a card per account with its six slots,
 * empty ones dashed. The type chips switch type; "Edit Party" opens that party's editor.
 */
export function BattleTypeView({ type }: { type: PartyType }) {
  const { data, loading, error } = useQuery(BattlePartiesQuery);
  const [editing, setEditing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ accountId: string; index: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [filter, setFilter] = useState(NO_GROUP_FILTER);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const {
    sorted: accounts,
    sort,
    sortBy,
  } = usePageSort(me?.accounts ?? NONE, {
    page: "battleType",
    ownLabel: "Battle Order",
    extraLabel: "Party Rank",
    extraOf: (a) => rankValue(a, type),
    groupInfo,
  });
  const ownOrder = sort.key === "own";
  const shown = useMemo(
    () =>
      accounts.filter((a) =>
        passesGroupFilter(filter, a.groupId ? groupInfo.get(a.groupId) : undefined),
      ),
    [accounts, filter, groupInfo],
  );
  const label = partyTypeLabel(type);
  const editingAccount = accounts.find((a) => a.id === editing);
  const viewingAccount = accounts.find((a) => a.id === viewing?.accountId);
  const viewingTarget =
    viewingAccount && viewing ? { ...partyOf(viewingAccount, type), index: viewing.index } : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/battle"
          className="text-blue-text inline-flex items-center gap-1 self-start text-sm font-medium hover:underline"
        >
          <ArrowLeft size={15} aria-hidden />
          All Types
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <span aria-hidden className="flex">
            <PartyTypeBadge type={type} size={28} />
          </span>
          {label} Parties
        </h1>
        <nav aria-label="Types" className="flex flex-wrap gap-1.5">
          {PARTY_TYPES.map((t) => (
            <Link
              key={t}
              href={`/battle/${partyTypeSlug(t)}`}
              aria-current={t === type ? "page" : undefined}
              aria-label={`${partyTypeLabel(t)} parties`}
              className={
                "rounded ring-offset-1 " +
                (t === type
                  ? "ring-foreground ring-2"
                  : "opacity-70 hover:opacity-100 hover:ring-2 hover:ring-foreground/40")
              }
            >
              <PartyTypeBadge type={t} size={26} />
            </Link>
          ))}
        </nav>
      </div>

      {me && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <SortBy {...sortBy} />
          <GroupFilterBar groups={me.groups} value={filter} onChange={setFilter} />
        </div>
      )}
      {error && <Alert tone="error">Couldn&apos;t load the parties: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the parties…
        </div>
      ) : me && accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">
            Battle parties are kept per account, one for each type plus a Generic one.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
        </div>
      ) : me ? (
        shown.length === 0 ? (
          <p className="text-muted p-8 text-center text-sm">No accounts match the filters.</p>
        ) : (
          <GroupedAccountList
            accounts={shown}
            groups={groupInfo}
            tab="BATTLE"
            layout="grid"
            label="Accounts"
            cardRem={ACCOUNT_CARD_REM}
            disabled={isGroupFilterOn(filter)}
            ownOrder={ownOrder}
            onUseOwnOrder={() => sortBy.onChange({ key: "own", dir: "asc" })}
            onProblem={setProblem}
            renderCard={(account, sortable) => (
              <AccountCard
                key={account.id}
                account={account}
                sortable={sortable}
                type={type}
                label={label}
                onEdit={() => setEditing(account.id)}
                onViewSlot={(index) => setViewing({ accountId: account.id, index })}
              />
            )}
          />
        )
      ) : null}

      <BattlePartyDialog
        target={editingAccount ? partyOf(editingAccount, type) : null}
        onClose={() => setEditing(null)}
      />
      <PokemonDetailsDialog target={viewingTarget} onClose={() => setViewing(null)} />
    </div>
  );
}

type Member = OwnedPokemonView & { key: string };

/** One account's card: its party slots, draggable to reorder by its header only. The Pokémon
 * inside are separately draggable, to reorder the party itself. */
function AccountCard({
  account,
  sortable: { setNode, style, isDragging, setHandle, handleProps },
  type,
  label,
  onEdit,
  onViewSlot,
}: {
  account: Account;
  sortable: CardSortable;
  type: PartyType;
  label: string;
  onEdit: () => void;
  onViewSlot: (index: number) => void;
}) {
  const party = partyOf(account, type);
  const [saveParty] = useMutation(SetBattlePartyMutation);
  const [slotProblem, setSlotProblem] = useState<string | null>(null);
  // While a reorder is saving, keep showing the dropped order.
  const [pendingMembers, setPendingMembers] = useState<Member[] | null>(null);

  const keyedMembers = useMemo(
    () => party.members.map((m, i): Member => ({ ...m, key: m.id ?? `slot-${i}` })),
    [party.members],
  );
  const members = pendingMembers ?? keyedMembers;
  const slots = Array.from({ length: PARTY_MAX }, (_, i) => members[i] ?? null);
  // The account's own Battle notes: notes on one Pokémon count on that Pokémon's card instead.
  const openNotes = account.notes.filter(
    (n) => n.tab === "BATTLE" && !n.done && !n.ownedPokemonId,
  ).length;

  const slotSensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  function onSlotDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const keys = members.map((m) => m.key);
    const from = keys.indexOf(String(active.id));
    const to = keys.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    const nextKeys = [...keys];
    nextKeys.splice(to, 0, ...nextKeys.splice(from, 1));
    const next = nextKeys.map((k) => members.find((m) => m.key === k)!);
    setPendingMembers(next);
    setSlotProblem(null);
    saveParty({
      variables: { accountId: account.id, type, members: next.map(toInput), rating: party.rating },
    })
      .catch((err: Error) => setSlotProblem(`Couldn't reorder the party: ${err.message}`))
      .finally(() => setPendingMembers(null));
  }

  return (
    <li
      ref={setNode}
      style={style}
      aria-label={account.name}
      // As wide as its Pokémon cards (w-min): the header's contain-inline-size keeps a long name
      // from widening it.
      className={
        "border-border bg-surface flex w-min flex-col overflow-hidden rounded-xl border " +
        (isDragging ? "relative z-10 shadow-lg" : "")
      }
    >
      {/* Header: the team background, with the account's emblem, name and buttons on it. Drag
          it by the header to reorder; the slots below aren't part of the drag handle. */}
      <div
        ref={setHandle}
        {...handleProps}
        className={`relative flex min-h-14 cursor-grab items-center gap-2 px-3 py-2 touch-none contain-inline-size active:cursor-grabbing ${
          BANNER_INK[account.team] === "white" ? "text-white" : "text-[#111827]"
        }`}
      >
        <TeamBanner cover size="card" team={account.team} />
        <div className="relative flex min-w-0 flex-1 items-center gap-2">
          <TeamEmblem team={account.team} size={28} outline={BANNER_INK[account.team]} />
          <h2
            className={`min-w-0 flex-1 truncate font-semibold ${
              BANNER_INK[account.team] === "white"
                ? "[text-shadow:0_1px_2px_rgb(0_0_0/0.6)]"
                : "[text-shadow:0_1px_2px_rgb(255_255_255/0.6)]"
            }`}
          >
            {account.name}
          </h2>
          {party.rating && (
            <span title={`${party.rating} rank`} className="shrink-0">
              <span className="sr-only">Rank </span>
              {/* A thicker outline than rank-text's 2px, for the bigger letter on the banner. */}
              <RatingLetter
                rating={party.rating}
                className="text-3xl leading-none [-webkit-text-stroke-width:4px]"
              />
            </span>
          )}
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${label} party for ${account.name}${openNotes ? ` (${openNotes} open notes)` : ""}`}
            title="Edit Party"
            className="relative grid size-8 shrink-0 place-items-center rounded-md hover:bg-current/15"
          >
            <Pencil size={16} aria-hidden />
            {openNotes > 0 && (
              <span
                aria-hidden
                className="bg-gold text-on-gold absolute -right-1 -top-1 grid size-4 place-items-center rounded-full text-[10px] font-semibold"
              >
                {openNotes}
              </span>
            )}
          </button>
        </div>
      </div>
      <CeladonGradient />
      <div className="p-1.5">
        {slotProblem && <p className="text-danger-text mb-2 text-xs">{slotProblem}</p>}
        <DndContext
          sensors={slotSensors}
          collisionDetection={closestCenter}
          onDragEnd={onSlotDragEnd}
        >
          <SortableContext items={members.map((m) => m.key)} strategy={rectSortingStrategy}>
            <ol className={SLOT_GRID} aria-label={`${account.name}'s party`}>
              {slots.map((m, i) =>
                m ? (
                  <PartySlotItem
                    key={m.key}
                    member={m}
                    accountName={account.name}
                    openNotes={
                      account.notes.filter(
                        (n) => n.tab === "BATTLE" && !n.done && !!m.id && n.ownedPokemonId === m.id,
                      ).length
                    }
                    onView={() => onViewSlot(i)}
                  />
                ) : (
                  <li key={`empty-${i}`} aria-label="Empty slot">
                    <button
                      type="button"
                      onClick={() => onViewSlot(i)}
                      aria-label={`Add a Pokémon for ${account.name}`}
                      className={`border-border text-muted hover:bg-highlight grid place-items-center rounded-lg border-[3px] border-dashed text-xs transition-colors ${SLOT_SIZE}`}
                    >
                      Empty
                    </button>
                  </li>
                ),
              )}
            </ol>
          </SortableContext>
        </DndContext>
      </div>
    </li>
  );
}

/** One Pokémon slot in an account's card: shows its details, draggable to reorder the party. */
function PartySlotItem({
  member,
  accountName,
  openNotes,
  onView,
}: {
  member: Member;
  accountName: string;
  /** Open (not done) notes on this Pokémon, shown in the top-right corner like Edit Party's. */
  openNotes: number;
  onView: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: member.key,
  });

  const ivs = [member.ivAttack, member.ivDefense, member.ivStamina];
  // A saved CP, or one worked out from the level, IVs and base stats when none was saved.
  const cp = member.cp ?? workedOutCp(member);
  const percent = ivPercent(member.ivAttack, member.ivDefense, member.ivStamina);
  const types = member.pokemon?.types ?? [];

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button
        type="button"
        {...attributes}
        {...listeners}
        onClick={onView}
        aria-label={`${baseName(member)}'s details for ${accountName}${openNotes ? ` (${openNotes} open notes)` : ""}`}
        title={baseName(member)}
        className={`bg-background/40 hover:bg-highlight relative flex cursor-grab touch-none flex-col items-center rounded-lg border-[3px] px-0.5 py-1 text-center text-xs leading-4 transition-colors active:cursor-grabbing ${SLOT_SIZE} ${
          RANK_BORDER[levelRank(member.level)]
        } ${isDragging ? "z-10 shadow-lg" : ""}`}
      >
        {openNotes > 0 && (
          <span
            aria-hidden
            className="bg-gold text-on-gold absolute top-0.5 right-0.5 z-[1] grid size-4 place-items-center rounded-full text-[10px] font-semibold"
          >
            {openNotes}
          </span>
        )}
        {/* Badges in the card's top-left corner, shiny first, one above the other. */}
        {(member.shiny || member.shadow || member.purified) && (
          <span className="absolute top-0.5 left-0.5 z-[1] flex flex-col gap-0.5">
            {member.shiny && <StatusBadge icon="shiny" label="Shiny" />}
            {(member.shadow || member.purified) && (
              <StatusBadge
                icon={member.shadow ? "shadow" : "purified"}
                label={member.shadow ? "Shadow" : "Purified"}
              />
            )}
          </span>
        )}
        {/* The picture's band: edge to edge across the top (negative margins undo the card's
            padding), so a background fills everything behind the picture up to the name. The
            Pokémon's types sit in its bottom-right corner, leaving the name the card's whole
            width. */}
        <span
          className="relative -mx-0.5 -mt-1 flex shrink-0 justify-center self-stretch rounded-t-[5px] bg-cover bg-center bg-no-repeat pt-1 pb-0.5"
          style={
            member.locationCard
              ? {
                  backgroundImage: `url(${locationCardUrl(member.locationCard, 240)})`,
                }
              : undefined
          }
          title={member.locationCard ? locationCardLabel(member.locationCard) : undefined}
        >
          {/* On a background, a soft white glow around the Pokémon keeps it clear of the scene. */}
          <span
            className={`flex shrink-0 ${
              member.locationCard
                ? "[&_img]:[filter:drop-shadow(0_0_3px_rgb(255_255_255/0.9))_drop-shadow(0_0_6px_rgb(255_255_255/0.6))]"
                : ""
            }`}
          >
            {member.pokemon ? (
              <PokemonAvatar pokemon={member.pokemon} size={PICTURE} shiny={member.shiny} />
            ) : (
              <span
                aria-hidden
                className="bg-highlight rounded-full"
                style={{ width: PICTURE, height: PICTURE }}
              />
            )}
          </span>
          {types.length > 0 && (
            <span className="absolute right-0.5 bottom-0.5 flex flex-col gap-1">
              {types.map((t) => (
                // A white ring keeps the icon clear on a background scene.
                <span key={t} className="flex rounded-full ring-1 ring-white">
                  <TypeBadge type={t} size={16} />
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="flex w-full min-w-0 flex-col items-center">
          <span className="max-w-full truncate text-sm leading-5 font-medium">
            {baseName(member)}
          </span>
          <span className="max-w-full truncate">
            Lv{" "}
            {member.level == null ? (
              <Missing />
            ) : (
              <RankText rank={levelRank(member.level)}>{member.level}</RankText>
            )}{" "}
            · CP {cp == null ? <Missing /> : cp}
          </span>
          <span className="max-w-full truncate">
            {/* The IV percent, then the three IVs (no "·" between, to save room). */}
            {percent == null ? (
              <>
                <Missing />%
              </>
            ) : (
              <RankText rank={percentRank(percent)}>{percent}%</RankText>
            )}{" "}
            {ivs.map((iv, i) => (
              <span key={i}>
                {i > 0 && (isRanked(ivs[i - 1]) || isRanked(iv) ? "/" : " / ")}
                {iv == null ? <Missing /> : <RankText rank={ivRank(iv)}>{iv}</RankText>}
              </span>
            ))}
          </span>
          {[member.fastMove, member.chargedMove, member.chargedMove2].map((move, i) => (
            <span key={i} className="flex max-w-full min-w-0 items-center gap-1">
              {move && MOVE_TYPES[move] && <TypeBadge type={MOVE_TYPES[move]} size={14} />}
              <span className="truncate">{move ? moveLabel(move) : <Missing />}</span>
            </span>
          ))}
        </span>
      </button>
    </li>
  );
}

/**
 * Every Pokémon card, filled or empty, is this size on every screen: 116px wide and 180px tall
 * (the picture, then six lines).
 */
const SLOT_SIZE = "h-[11.25rem] w-[7.25rem]";
/** The Pokémon picture's size in a card. */
const PICTURE = 64;
/**
 * An account's Pokémon cards: three across with 4px gaps (two on phones narrower than 418px,
 * where three wouldn't fit inside a group's box: 370px plus the box's 16px and the page's 32px).
 */
const SLOT_GRID =
  "grid grid-cols-[repeat(2,max-content)] gap-1 min-[26.125rem]:grid-cols-[repeat(3,max-content)]";
/**
 * An account card's width with three Pokémon cards across: 3 × 116px, two 4px gaps, 6px padding
 * and a 1px border each side (370px). GroupedAccountList counts columns with it. A group of four
 * is 1520px wide, so it fits in one row from a 1823px-wide window with the side nav open.
 */
const ACCOUNT_CARD_REM = 23.125;

const RANK_TEXT: Record<Rank, string> = {
  gold: "rank-text text-rank-gold",
  purple: "rank-text text-rank-purple",
  blue: "rank-text text-rank-blue",
  orange: "rank-text text-rank-orange",
  plain: "",
};

const RANK_BORDER: Record<Rank, string> = {
  gold: "border-rank-gold",
  purple: "border-rank-purple",
  blue: "border-rank-blue",
  orange: "border-rank-orange",
  // A thin theme-colored line on the outer edge; the 3px border stays (transparent) so every slot
  // is the same size.
  plain: "border-transparent outline-1 -outline-offset-1 outline-border",
};

/** Colored IVs already have room around them (rank-text's padding), so their slashes need no spaces. */
const isRanked = (iv: number | null) => ivRank(iv) !== "plain";

function RankText({ rank, children }: { rank: Rank; children: ReactNode }) {
  return <span className={RANK_TEXT[rank]}>{children}</span>;
}

/** A 20px game badge (shiny, shadow or purified) for the corner of the Pokémon's card. */
function StatusBadge({ icon, label }: { icon: keyof typeof STATUS_ICONS; label: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(STATUS_ICONS[icon], { width: 20 })}
      alt={label}
      title={label}
      width={20}
      height={20}
      className="size-5 object-contain"
    />
  );
}

function Missing() {
  return <span className="text-muted">–</span>;
}
