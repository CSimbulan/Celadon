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
import { useMemo, useState } from "react";
import type { BattlePartiesQuery as BattlePartiesData } from "@/gql/graphql";
import { PARTY_MAX } from "@/lib/battle";
import { BATTLE_FLAGS } from "@/lib/owned-pokemon";
import { POKEMON_TYPES, TYPE_INFO, typeSlug, type PokemonType } from "@/lib/pokemon-types";
import { sortByPosition } from "@/lib/position";
import { BattlePartiesQuery, MoveAccountMutation, SetBattlePartyMutation } from "../operations";
import { BattlePartyDialog, type PartyTarget } from "./BattlePartyDialog";
import { ratingLabel, ratingStyle } from "./BattleParties";
import {
  baseName,
  detailsSummary,
  FlagBadges,
  toInput,
  toView,
  TypeIcons,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { PokemonAvatar, TypeBadge } from "./PokemonBadges";
import { PokemonDetailsDialog } from "./PokemonDetailsDialog";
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

function partyOf(account: Account, type: PokemonType): PartyTarget {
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
export function BattleTypeView({ type }: { type: PokemonType }) {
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
  const label = TYPE_INFO[type].label;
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
            <TypeBadge type={type} size={28} />
          </span>
          {label} Parties
        </h1>
        <nav aria-label="Types" className="flex flex-wrap gap-1.5">
          {POKEMON_TYPES.map((t) => (
            <Link
              key={t}
              href={`/battle/${typeSlug(t)}`}
              aria-current={t === type ? "page" : undefined}
              aria-label={`${TYPE_INFO[t].label} parties`}
              className={
                "rounded ring-offset-1 " +
                (t === type
                  ? "ring-foreground ring-2"
                  : "opacity-70 hover:opacity-100 hover:ring-2 hover:ring-foreground/40")
              }
            >
              <TypeBadge type={t} size={26} />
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
            Battle parties are kept per account, one for each type.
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
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Accounts">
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
  type: PokemonType;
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
  const openNotes = account.notes.filter((n) => n.tab === "BATTLE" && !n.done).length;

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
        <div className="mb-2 flex items-center">
          <span
            className={`rounded-full border px-2 py-0.5 text-xs font-medium ${ratingStyle(party.rating).className}`}
            style={ratingStyle(party.rating).style}
          >
            {ratingLabel(party.rating)}
          </span>
        </div>
        {slotProblem && <p className="text-danger-text mb-2 text-xs">{slotProblem}</p>}
        <DndContext
          sensors={slotSensors}
          collisionDetection={closestCenter}
          onDragEnd={onSlotDragEnd}
        >
          <SortableContext items={members.map((m) => m.key)} strategy={rectSortingStrategy}>
            <ol className="grid grid-cols-2 gap-1.5" aria-label={`${account.name}'s party`}>
              {slots.map((m, i) =>
                m ? (
                  <PartySlotItem
                    key={m.key}
                    member={m}
                    accountName={account.name}
                    onView={() => onViewSlot(i)}
                  />
                ) : (
                  <li key={`empty-${i}`} aria-label="Empty slot">
                    <button
                      type="button"
                      onClick={() => onViewSlot(i)}
                      aria-label={`Add a Pokémon for ${account.name}`}
                      className="border-border text-muted hover:bg-highlight grid min-h-[46px] w-full place-items-center rounded-lg border border-dashed text-xs transition-colors"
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
  onView,
}: {
  member: Member;
  accountName: string;
  onView: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: member.key,
  });

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button
        type="button"
        {...attributes}
        {...listeners}
        onClick={onView}
        aria-label={`${baseName(member)}'s details for ${accountName}`}
        title={baseName(member)}
        className={
          "border-border bg-background/40 hover:bg-highlight flex w-full min-w-0 cursor-grab touch-none items-start gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors active:cursor-grabbing " +
          (isDragging ? "relative z-10 shadow-lg" : "")
        }
      >
        {member.pokemon ? (
          <PokemonAvatar pokemon={member.pokemon} size={40} shiny={member.shiny} />
        ) : (
          <span aria-hidden className="bg-highlight size-10 shrink-0 rounded-full" />
        )}
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-medium">{baseName(member)}</span>
            <TypeIcons pokemon={member} size={14} />
          </span>
          <span className="flex flex-wrap gap-0.5">
            <FlagBadges pokemon={member} flags={BATTLE_FLAGS} />
          </span>
          {detailsSummary(member) && (
            <span className="text-muted text-[11px] leading-snug break-words">
              {detailsSummary(member)}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
