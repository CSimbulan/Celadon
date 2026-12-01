"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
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
  type PartyType,
} from "@/lib/battle";
import { ivPercent, ivRank, levelRank, percentRank, type Rank } from "@/lib/battle-rank";
import { gameImage, STATUS_ICONS } from "@/lib/game-images";
import { locationCardLabel, locationCardUrl } from "@/lib/location-cards";
import { MOVE_TYPES } from "@/lib/move-types";
import { sortByPosition } from "@/lib/position";
import { BattlePartiesQuery, MoveAccountMutation, SetBattlePartyMutation } from "../operations";
import { BattlePartyDialog, type PartyTarget } from "./BattlePartyDialog";
import {
  baseName,
  moveLabel,
  toInput,
  toView,
  TypeIcons,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { PartyTypeBadge, PokemonAvatar, TypeBadge } from "./PokemonBadges";
import { workedOutCp } from "./OwnedPokemonDetails";
import { PokemonDetailsDialog } from "./PokemonDetailsDialog";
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
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space to pick up the account, use the up and down arrow keys to move " +
    "it, then Space again to drop it, or Escape to cancel.",
};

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
  const [move] = useMutation(MoveAccountMutation);
  const [problem, setProblem] = useState<string | null>(null);
  // While a move is saving, keep showing the dropped order.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);

  const me = data?.me;
  const accounts = useMemo(() => {
    const all = sortByPosition(me?.accounts ?? []);
    if (!pendingOrder) return all;
    const byId = new Map(all.map((a) => [a.id, a]));
    const ordered = pendingOrder.flatMap((id) => byId.get(id) ?? []);
    // Accounts added meanwhile go at the end.
    return [...ordered, ...all.filter((a) => !pendingOrder.includes(a.id))];
  }, [me, pendingOrder]);
  const label = partyTypeLabel(type);
  const editingAccount = accounts.find((a) => a.id === editing);
  const viewingAccount = accounts.find((a) => a.id === viewing?.accountId);
  const viewingTarget =
    viewingAccount && viewing ? { ...partyOf(viewingAccount, type), index: viewing.index } : null;

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = accounts.map((a) => a.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    const index = next.indexOf(String(active.id));
    setPendingOrder(next);
    setProblem(null);
    move({
      variables: {
        id: String(active.id),
        beforeId: next[index - 1] ?? null,
        afterId: next[index + 1] ?? null,
        tab: "BATTLE",
      },
    })
      .catch((err: Error) => setProblem(`Couldn't move the account: ${err.message}`))
      .finally(() => setPendingOrder(null));
  }

  // What screen readers hear while reordering, by account name and position.
  const nameOf = (id: string | number) => accounts.find((a) => a.id === id)?.name ?? "Account";
  const place = (id: string | number) =>
    `position ${accounts.findIndex((a) => a.id === id) + 1} of ${accounts.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${nameOf(active.id)} at ${place(over.id)}.` : `Dropped ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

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
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_HELP }}
        >
          <SortableContext items={accounts.map((a) => a.id)} strategy={rectSortingStrategy}>
            <ul
              className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,27rem),1fr))] gap-3"
              aria-label="Accounts"
            >
              {accounts.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  type={type}
                  label={label}
                  onEdit={() => setEditing(account.id)}
                  onViewSlot={(index) => setViewing({ accountId: account.id, index })}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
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
  type,
  label,
  onEdit,
  onViewSlot,
}: {
  account: Account;
  type: PartyType;
  label: string;
  onEdit: () => void;
  onViewSlot: (index: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: account.id });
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
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-label={account.name}
      className={
        "border-border bg-surface flex flex-col overflow-hidden rounded-xl border " +
        (isDragging ? "relative z-10 shadow-lg" : "")
      }
    >
      {/* Header: the team background, with the account's emblem, name and buttons on it. Drag
          it by the header to reorder; the slots below aren't part of the drag handle. */}
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Drag ${account.name}`}
        className={`relative flex min-h-14 cursor-grab items-center gap-2 px-3 py-2 touch-none active:cursor-grabbing ${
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
      <div className="p-3">
        {slotProblem && <p className="text-danger-text mb-2 text-xs">{slotProblem}</p>}
        <DndContext
          sensors={slotSensors}
          collisionDetection={closestCenter}
          onDragEnd={onSlotDragEnd}
        >
          <SortableContext items={members.map((m) => m.key)} strategy={rectSortingStrategy}>
            <ol
              className="grid grid-cols-2 gap-1.5 md:grid-cols-3"
              aria-label={`${account.name}'s party`}
            >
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
                      className={`border-border text-muted hover:bg-highlight grid w-full place-items-center rounded-lg border-[3px] border-dashed text-xs transition-colors ${SLOT_HEIGHT}`}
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

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button
        type="button"
        {...attributes}
        {...listeners}
        onClick={onView}
        aria-label={`${baseName(member)}'s details for ${accountName}${openNotes ? ` (${openNotes} open notes)` : ""}`}
        title={baseName(member)}
        className={`bg-background/40 hover:bg-highlight desktop:flex-col desktop:gap-0 flex w-full min-w-0 cursor-grab touch-none desktop:text-center items-center justify-center gap-1 rounded-lg border-[3px] px-1 py-1 text-left text-[11px] leading-4 sm:gap-1.5 sm:px-1.5 sm:text-xs transition-colors active:cursor-grabbing ${SLOT_HEIGHT} ${
          RANK_BORDER[levelRank(member.level)]
        } relative ${isDragging ? "z-10 shadow-lg" : ""}`}
      >
        {openNotes > 0 && (
          <span
            aria-hidden
            className="bg-gold text-on-gold absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full text-[10px] font-semibold"
          >
            {openNotes}
          </span>
        )}
        {/* Badges in the card's top-left corner, shiny first: side by side below `desktop`,
            stacked from `desktop`. */}
        {(member.shiny || member.shadow || member.purified) && (
          <span className="desktop:flex-col absolute top-0.5 left-0.5 flex gap-0.5">
            {member.shiny && <StatusBadge icon="shiny" label="Shiny" />}
            {(member.shadow || member.purified) && (
              <StatusBadge
                icon={member.shadow ? "shadow" : "purified"}
                label={member.shadow ? "Shadow" : "Purified"}
              />
            )}
          </span>
        )}
        {/* Below `desktop` a 48px picture (32px on phones) sits left of left-aligned text, vertically
            centred; from
            `desktop` a 64px one sits on top and the text is centred. PokemonAvatar fixes its size
            inline, so each size is its own element (same image file). The picture's area reaches
            the card's edges (negative margins undo the card's padding), so a background fills
            everything behind the picture up to the name: the left column below `desktop`, the
            top band from `desktop`. */}
        <span
          className={`desktop:-mx-1.5 desktop:-mt-1 desktop:mb-0 desktop:justify-center desktop:pt-1 desktop:pb-0.5 desktop:pl-0 desktop:pr-0 desktop:rounded-l-none desktop:rounded-t-[5px] -my-1 -ml-1 sm:-ml-1.5 flex shrink-0 items-center self-stretch rounded-l-[5px] bg-[length:auto_100%] bg-center bg-no-repeat pr-1 pl-1 sm:pl-1.5 desktop:bg-cover ${
            // On a background, a soft white glow around the Pokémon keeps it clear of the scene.
            member.locationCard
              ? "[&_img]:[filter:drop-shadow(0_0_3px_rgb(255_255_255/0.9))_drop-shadow(0_0_6px_rgb(255_255_255/0.6))]"
              : ""
          }`}
          style={
            member.locationCard
              ? {
                  backgroundImage: `url(${locationCardUrl(member.locationCard, 240)})`,
                }
              : undefined
          }
          title={member.locationCard ? locationCardLabel(member.locationCard) : undefined}
        >
          {(
            [
              // Phones (narrow cards): smaller, so the name and IVs beside it fit.
              [32, "flex shrink-0 sm:hidden"],
              [48, "hidden shrink-0 sm:flex desktop:hidden"],
              [64, "hidden shrink-0 desktop:flex"],
            ] as const
          ).map(([size, className]) => (
            <span key={size} className={className}>
              {member.pokemon ? (
                <PokemonAvatar pokemon={member.pokemon} size={size} shiny={member.shiny} />
              ) : (
                <span
                  aria-hidden
                  className="bg-highlight rounded-full"
                  style={{ width: size, height: size }}
                />
              )}
            </span>
          ))}
        </span>
        <span className="desktop:w-full desktop:flex-none desktop:items-center flex min-w-0 flex-1 flex-col items-start">
          <span className="flex max-w-full min-w-0 items-center gap-1">
            <span className="truncate text-[13px] leading-5 font-medium sm:text-sm">
              {baseName(member)}
            </span>
            <TypeIcons pokemon={member} size={14} />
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
            {percent == null ? (
              <>
                <Missing />%
              </>
            ) : (
              <RankText rank={percentRank(percent)}>{percent}%</RankText>
            )}{" "}
            ·{" "}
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

/** Every slot, filled or empty, is the same height: six lines (beside the picture below
 * `desktop`, under it from `desktop`). */
const SLOT_HEIGHT = "h-[7.25rem] desktop:h-[11.25rem]";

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
