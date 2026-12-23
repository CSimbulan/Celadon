"use client";

import { useMutation, useQuery } from "@apollo/client/react";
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
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, GripVertical, Import, StickyNote, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { NoteFieldsFragment } from "@/gql/graphql";
import {
  BATTLE_RATINGS,
  copyForParty,
  importChoices,
  importSources,
  PARTY_MAX,
  partyTypeLabel,
  pickerType,
  type BattleRating,
  type PartyType,
} from "@/lib/battle";
import { BATTLE_FLAGS, ownedPokemon, PARTY_FLAGS, SIZE_FLAGS } from "@/lib/owned-pokemon";
import { noteOnPage } from "@/lib/notes";
import { BattlePartiesQuery, CreateNoteMutation, SetBattlePartyMutation } from "../operations";
import { editPartyHelp, pokemonNotesHelp } from "../help/battle";
import { Dialog } from "./Dialog";
import {
  AddNoteButton,
  draftExtras,
  NoteItem,
  PendingNotes,
  useReportUnsaved,
  useUnsavedNotesGuard,
  type NoteDraft,
} from "./Notes";
import {
  baseName,
  FlagBadges,
  FlagToggles,
  detailsSummary,
  OwnedPokemonLabel,
  ownedName,
  toInput,
  toView,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { detailsProblem, OwnedPokemonDetails } from "./OwnedPokemonDetails";
import { PokemonPicker } from "./PokemonPicker";
import { RatingLetter } from "./RatingLetter";
import { Alert, button, iconButton, togglePill } from "./ui";

export type PartyTarget = {
  account: { id: string; name: string };
  type: PartyType;
  members: OwnedPokemonView[];
  rating: BattleRating | null;
  notes: NoteFieldsFragment[];
};

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the dialog.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space or Enter to pick up the Pokémon, use the arrow keys to move it, " +
    "then Space or Enter again to drop it, or Escape to cancel.",
};

/**
 * Edit one account's party for one type: add attackers (the picker offers that type unless "Show
 * all types" is ticked), tag them, drag to reorder or remove them, and rate the party. Saves on Save;
 * leaving with changes (or an unsaved note) asks "Discard Changes?" first. Each Pokémon's notes
 * button opens its own notes (PokemonNotesDialog); those of a Pokémon added in this edit are kept
 * here and saved with the party.
 */
export function BattlePartyDialog({
  target,
  onClose,
}: {
  target: PartyTarget | null;
  onClose: () => void;
}) {
  // The editor puts its save function here, for the Save button in the dialog's action row.
  const saveRef = useRef<() => void>(null);
  const { guard, requestClose, confirm } = useUnsavedNotesGuard(
    onClose,
    "Your changes to this party, or a note you were writing, haven't been saved. They will be lost if you leave.",
  );
  return (
    <Dialog
      open={!!target}
      onClose={requestClose}
      wide
      title={target ? `${target.account.name} · ${partyTypeLabel(target.type)} Party` : ""}
      help={editPartyHelp}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={requestClose}>
            Cancel
          </button>
          <button type="button" className={button.save} onClick={() => saveRef.current?.()}>
            Save
          </button>
        </>
      }
    >
      {/* Keyed so each party starts from its saved state. */}
      {target &&
        guard(
          <PartyEditor
            key={`${target.account.id}:${target.type}`}
            target={target}
            onClose={requestClose}
            saveRef={saveRef}
          />,
        )}
      {confirm}
    </Dialog>
  );
}

type Member = OwnedPokemonView & { key: string };

/** Keys for party members, unique on the page. */
let nextKey = 0;
const withKey = (m: OwnedPokemonView): Member => ({ ...m, key: String(nextKey++) });

const RATING_CHOICES: { value: BattleRating | null; label: string }[] = [
  { value: null, label: "Not Rated" },
  ...BATTLE_RATINGS.map((r) => ({ value: r, label: r })),
];

function PartyEditor({
  target,
  onClose,
  saveRef,
}: {
  target: PartyTarget;
  onClose: () => void;
  saveRef: RefObject<(() => void) | null>;
}) {
  // A Pokémon kept before notes existed has no id of its own yet: each gets one straight away
  // (saved quietly below), so its notes have something to attach to.
  const [initial] = useState(() =>
    target.members.map((m) => (m.id ? m : { ...m, id: crypto.randomUUID() })),
  );
  // Each member gets a key that stays put when it's moved, so its details boxes move with it.
  const [members, setMembers] = useState<Member[]>(() => initial.map(withKey));
  // The Pokémon (by id) the party had when it opened: their notes save right away. Notes on ones
  // added here wait in `pendingNotes` (by Pokémon id) and are created once the party is saved.
  // Each leaves the list as it's created, so a failure leaves only the rest to retry.
  const [savedIds] = useState(() => new Set(initial.map((m) => m.id)));
  const [pendingNotes, setPendingNotes] = useState<Map<string, NoteDraft[]>>(new Map());
  const pendingOf = (id: string | null) => (id && pendingNotes.get(id)) || [];
  const setPendingOf = (id: string, notes: NoteDraft[]) =>
    setPendingNotes((all) => new Map(all).set(id, notes));
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleDetails = (key: string, open?: boolean) =>
    setExpanded((all) => {
      const next = new Set(all);
      if (open ?? !next.has(key)) next.add(key);
      else next.delete(key);
      return next;
    });
  const [rating, setRating] = useState(target.rating);
  // Every Pokémon can be added; the checkbox narrows the search to the party's type.
  const [onlyType, setOnlyType] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [save] = useMutation(SetBattlePartyMutation);
  const [createNote] = useMutation(CreateNoteMutation);
  // Saving the party and then its new notes, so a second click on Save can't send them twice.
  const saving = useRef(false);
  // This account's other parties, to import from: the page that opened this has them loaded.
  const { data: partiesData } = useQuery(BattlePartiesQuery);
  const sources = importSources(
    partiesData?.me.accounts.find((a) => a.id === target.account.id)?.battleParties ?? [],
    target.type,
  );
  // Changed since it opened (and not saved yet): leaving asks first.
  const [saved, setSaved] = useState(false);
  const changed =
    rating !== target.rating ||
    JSON.stringify(members.map(toInput)) !== JSON.stringify(target.members.map(toInput));
  const notesWaiting = members.some((m) => pendingOf(m.id).length > 0);
  useReportUnsaved((changed || notesWaiting) && !saved);
  const full = members.length >= PARTY_MAX;
  const typeLabel = partyTypeLabel(target.type);
  const searchType = onlyType ? pickerType(target.type) : undefined;
  // This party's notes (its type's sub-tab), its Pokémon's included: those say which Pokémon.
  const accountNotes = target.notes.filter((n) => noteOnPage(n, "BATTLE", target.type));

  const replace = (i: number, next: Member) => {
    setMembers((ms) => ms.map((m, j) => (j === i ? next : m)));
    // An edit clears the last save's complaint; the next Save checks again.
    setProblem(null);
  };

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );
  const indexOf = (key: unknown) => members.findIndex((m) => m.key === String(key));
  function onDragEnd({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id)
      setMembers((ms) => arrayMove(ms, indexOf(active.id), indexOf(over.id)));
  }
  // What screen readers hear while a Pokémon is moved.
  const spoken = (key: unknown) => {
    const m = members[indexOf(key)];
    return m ? baseName(m) : "Pokémon";
  };
  const place = (key: unknown) => `position ${indexOf(key) + 1} of ${members.length}`;

  async function onSave() {
    if (saving.current) return;
    saving.current = true;
    try {
      await saveAll();
    } finally {
      saving.current = false;
    }
  }

  async function saveAll() {
    setProblem(null);
    for (const m of members) {
      const issue = detailsProblem(m);
      if (issue) {
        toggleDetails(m.key, true);
        setProblem(`Check ${baseName(m)}'s details. ${issue}`);
        return;
      }
    }
    try {
      await save({
        variables: {
          accountId: target.account.id,
          type: target.type,
          members: members.map(toInput),
          rating,
        },
      });
    } catch (err) {
      setProblem(`Couldn't save the party: ${(err as Error).message}`);
      return;
    }
    // The new Pokémon are in the party now, so their notes can be created (each was checked when
    // Add Note kept it). Retrying after a failure saves the same party again, which is harmless.
    for (const m of members) {
      const notes = pendingOf(m.id);
      for (const [i, note] of notes.entries()) {
        try {
          await createNote({
            variables: {
              accountId: target.account.id,
              tab: "BATTLE",
              subTab: target.type,
              text: note.text,
              priority: note.high ? "HIGH" : "NORMAL",
              ...draftExtras(note),
              ownedPokemonId: m.id,
            },
          });
          setPendingOf(m.id!, notes.slice(i + 1));
        } catch (err) {
          setProblem(
            `Saved the party, but couldn't save a note on ${baseName(m)}: ${(err as Error).message}`,
          );
          return;
        }
      }
    }
    // Saved: report it before closing, so only an unsaved note still asks.
    flushSync(() => setSaved(true));
    onClose();
  }

  useEffect(() => {
    saveRef.current = onSave;
  });

  useEffect(() => {
    if (target.members.some((m) => !m.id)) {
      void save({
        variables: {
          accountId: target.account.id,
          type: target.type,
          members: initial.map(toInput),
          rating: target.rating,
        },
      }).catch(() => {});
    }
    // Runs once, to persist the ids given above: the editor remounts (new `key`) per party.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNotesOf = (id: string | null) =>
    target.notes.filter((n) => !!id && n.ownedPokemonId === id && !n.done).length +
    pendingOf(id).length;
  const noted = members.find((m) => !!notesFor && m.id === notesFor) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Rating</legend>
        <div className="flex flex-wrap gap-2">
          {RATING_CHOICES.map((choice) => {
            const checked = rating === choice.value;
            return (
              <label
                key={choice.label}
                className={
                  "has-focus-visible:outline-foreground cursor-pointer rounded-full border-2 px-3 py-1 text-sm font-medium transition-colors has-focus-visible:outline-2 " +
                  (checked
                    ? "border-blue-text/60 bg-celadon-blue text-on-blue"
                    : togglePill.offMuted)
                }
              >
                <input
                  type="radio"
                  name="rating"
                  className="sr-only"
                  checked={checked}
                  onChange={() => setRating(choice.value)}
                />
                {choice.value ? (
                  <RatingLetter rating={choice.value} className="text-base" />
                ) : (
                  choice.label
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <section className="flex flex-col gap-2" aria-labelledby="party-heading">
        <h3 id="party-heading" className="text-sm font-medium">
          Pokémon ({members.length} of {PARTY_MAX})
        </h3>
        {members.length > 0 ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            accessibility={{
              screenReaderInstructions: SCREEN_READER_HELP,
              announcements: {
                onDragStart: ({ active }) => `Picked up ${spoken(active.id)}, ${place(active.id)}.`,
                onDragOver: ({ active, over }) =>
                  over
                    ? `${spoken(active.id)} moved to ${place(over.id)}.`
                    : `${spoken(active.id)} is no longer over the party.`,
                onDragEnd: ({ active, over }) =>
                  over
                    ? `Dropped ${spoken(active.id)} at ${place(over.id)}.`
                    : `Dropped ${spoken(active.id)}.`,
                onDragCancel: ({ active }) => `Moving ${spoken(active.id)} was cancelled.`,
              },
            }}
          >
            <SortableContext
              items={members.map((m) => m.key)}
              strategy={verticalListSortingStrategy}
            >
              <ol
                className="border-border divide-border divide-y rounded-xl border"
                aria-label="Party"
              >
                {members.map((m, i) => (
                  <PartyRow
                    key={m.key}
                    member={m}
                    dragOff={members.length < 2}
                    openNotes={openNotesOf(m.id)}
                    expanded={expanded.has(m.key)}
                    onChange={(next) => replace(i, { ...next, key: m.key })}
                    onNotes={() => setNotesFor(m.id)}
                    onRemove={() => setMembers((ms) => ms.filter((_, j) => j !== i))}
                    onToggleDetails={() => toggleDetails(m.key)}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
        ) : (
          <p className="text-muted text-sm">No Pokémon yet. Add up to {PARTY_MAX} below.</p>
        )}
      </section>

      {full ? (
        <p className="text-muted text-sm" role="status">
          The party is full. Remove a Pokémon to add another.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <PokemonPicker
            label="Add Pokémon"
            value={null}
            type={searchType}
            placeholder={searchType ? `Search ${typeLabel} Pokémon` : "Search every type"}
            onChange={(picked) => {
              if (picked)
                setMembers((ms) => [
                  ...ms,
                  // An id straight away, so it can have notes before the party is saved.
                  withKey({
                    ...ownedPokemon(picked.id),
                    id: crypto.randomUUID(),
                    pokemon: picked,
                  }),
                ]);
            }}
          />
          {/* A Generic party has no type to narrow to. */}
          {pickerType(target.type) && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyType}
                onChange={(e) => setOnlyType(e.target.checked)}
              />
              Only {typeLabel} type
            </label>
          )}
          {sources.length > 0 && (
            <ImportFromParty
              sources={sources}
              current={members}
              onImport={(picked) => {
                setMembers((ms) => [
                  ...ms,
                  ...picked.map((m) => withKey(copyForParty(m, crypto.randomUUID()))),
                ]);
                setProblem(null);
              }}
            />
          )}
        </div>
      )}

      {problem && <Alert tone="error">{problem}</Alert>}

      <section className="flex flex-col gap-3" aria-labelledby="party-notes-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="party-notes-heading" className="text-sm font-medium">
            Notes
          </h3>
          <AddNoteButton
            accountId={target.account.id}
            tab="BATTLE"
            subTab={target.type}
            hint="Saved to this party right away. You don't need to click the party's Save."
          />
        </div>
        {accountNotes.length > 0 ? (
          <ul className="flex flex-col gap-2" aria-label="Notes">
            {accountNotes.map((note) => (
              <NoteItem key={note.id} note={note} showTab={!!note.ownedPokemonId} />
            ))}
          </ul>
        ) : (
          <p className="text-muted text-sm">No notes on this party yet.</p>
        )}
      </section>
      <PokemonNotesDialog
        target={target}
        pokemon={noted}
        pending={
          noted?.id && !savedIds.has(noted.id)
            ? { notes: pendingOf(noted.id), onChange: (notes) => setPendingOf(noted.id!, notes) }
            : null
        }
        onClose={() => setNotesFor(null)}
      />
    </div>
  );
}

/** One Pokémon in the editor's list: grip, picture and name, tags, notes, Remove and Details. */
function PartyRow({
  member: m,
  dragOff,
  openNotes,
  expanded,
  onChange,
  onNotes,
  onRemove,
  onToggleDetails,
}: {
  member: Member;
  /** It's the only Pokémon, so there's nowhere to move it. */
  dragOff: boolean;
  openNotes: number;
  expanded: boolean;
  onChange: (next: OwnedPokemonView) => void;
  onNotes: () => void;
  onRemove: () => void;
  onToggleDetails: () => void;
}) {
  const name = baseName(m);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: m.key, disabled: dragOff });
  return (
    <li
      ref={setNodeRef}
      // Up and down only: a row pulled sideways would make the dialog scroll that way.
      style={{
        transform: CSS.Translate.toString(transform && { ...transform, x: 0 }),
        transition,
      }}
      className={
        "relative flex flex-col gap-2 px-3 py-2 " +
        (isDragging ? "bg-surface ring-border z-10 rounded-xl shadow-lg ring-1" : "")
      }
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:min-w-44">
          <button
            type="button"
            ref={setActivatorNodeRef}
            // Not while dragging is off: they'd mark the button disabled for screen readers.
            {...(dragOff ? {} : { ...attributes, ...listeners })}
            aria-label={`Drag ${name}`}
            title="Drag to Reorder"
            disabled={dragOff}
            className="text-muted hover:text-foreground -ml-1.5 grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
          >
            <GripVertical size={16} aria-hidden />
          </button>
          <OwnedPokemonLabel pokemon={m} types="below" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <FlagToggles pokemon={m} flags={PARTY_FLAGS} onChange={onChange} />
          <div className="flex shrink-0 gap-0.5">
            <PokemonNotesButton name={name} open={openNotes} onClick={onNotes} />
            <IconButton label={`Remove ${name}`} onClick={onRemove}>
              <X size={15} aria-hidden />
            </IconButton>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`Details for ${name}`}
          onClick={onToggleDetails}
          className="text-blue-text inline-flex items-center gap-1 text-sm font-medium hover:underline"
        >
          <ChevronDown
            size={15}
            aria-hidden
            className={expanded ? "rotate-180 transition-transform" : "transition-transform"}
          />
          Details
        </button>
        {!expanded && (
          <span className="text-muted min-w-0 text-xs">
            {detailsSummary(m) || "Level, IVs, CP and moves"}
          </span>
        )}
      </div>
      {expanded && <OwnedPokemonDetails pokemon={m} onChange={onChange} />}
    </li>
  );
}

/** A party Pokémon's notes button, with its open count (notes waiting for Save included). */
function PokemonNotesButton({
  name,
  open,
  onClick,
}: {
  name: string;
  open: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Notes for ${name}${open ? ` (${open} open)` : ""}`}
      title={`Notes for ${name}`}
      className={iconButton.notes}
    >
      <StickyNote size={15} aria-hidden />
      {open > 0 && <span className="text-foreground text-xs font-semibold">{open}</span>}
    </button>
  );
}

/**
 * One party Pokémon's notes, opened from its notes button in the party editor: the list and Add
 * Note. Notes save as they're added or changed, so there's only Exit. For a Pokémon added in this
 * edit (`pending`), they're kept by the party editor instead, until the party is saved.
 */
function PokemonNotesDialog({
  target,
  pokemon,
  pending,
  onClose,
}: {
  target: PartyTarget;
  pokemon: OwnedPokemonView | null;
  pending: { notes: NoteDraft[]; onChange: (notes: NoteDraft[]) => void } | null;
  onClose: () => void;
}) {
  const { guard, requestClose, confirm } = useUnsavedNotesGuard(onClose);
  const name = pokemon ? baseName(pokemon) : "";
  const notes = pokemon?.id ? target.notes.filter((n) => n.ownedPokemonId === pokemon.id) : [];
  return (
    <Dialog
      open={!!pokemon}
      onClose={requestClose}
      title={`${target.account.name} · ${name} Notes`}
      help={pokemonNotesHelp}
      actions={
        <button type="button" className={button.cancel} onClick={requestClose}>
          Exit
        </button>
      }
    >
      {pokemon?.id &&
        pending &&
        guard(
          <div className="flex flex-col gap-3">
            <OwnedPokemonLabel pokemon={pokemon} />
            <PendingNotes
              notes={pending.notes}
              onChange={pending.onChange}
              hint={`${name} is new here, so its notes are saved with the party's Save.`}
            />
          </div>,
        )}
      {pokemon?.id &&
        !pending &&
        guard(
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <OwnedPokemonLabel pokemon={pokemon} />
              <AddNoteButton
                accountId={target.account.id}
                tab="BATTLE"
                subTab={target.type}
                ownedPokemonId={pokemon.id}
                hint={`Saved to ${name} right away. You don't need to click the party's Save.`}
              />
            </div>
            {notes.length > 0 ? (
              <ul className="flex flex-col gap-2" aria-label={`${name} notes`}>
                {notes.map((note) => (
                  <NoteItem key={note.id} note={note} />
                ))}
              </ul>
            ) : (
              <p className="text-muted text-sm">No notes on this Pokémon yet.</p>
            )}
          </div>,
        )}
      {confirm}
    </Dialog>
  );
}

type SourceParty = {
  type: PartyType;
  members: Parameters<typeof toView>[0][];
};

/**
 * "Import Pokémon": copy Pokémon from another of this account's parties. Pick the party, tick
 * which of its Pokémon to bring (ones already here start unticked, and only as many as fit start
 * ticked), and Add puts copies after this party's own. The other party doesn't change.
 */
function ImportFromParty({
  sources,
  current,
  onImport,
}: {
  sources: SourceParty[];
  current: OwnedPokemonView[];
  onImport: (picked: OwnedPokemonView[]) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState(sources[0]!.type);
  // The other party may have been emptied meanwhile: fall back to the first one there is.
  const source = sources.find((p) => p.type === type) ?? sources[0]!;
  const choices = importChoices(current, source.members.map(toView));
  // Ticks the owner changed, by position; the rest follow `importChoices`.
  const [ticks, setTicks] = useState<Map<number, boolean>>(new Map());
  const ticked = (i: number) => ticks.get(i) ?? choices[i]!.ticked;
  const picked = choices.filter((_, i) => ticked(i)).map((c) => c.pokemon);
  const room = PARTY_MAX - current.length;
  const tooMany = picked.length > room;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((o) => !o)}
        className="text-blue-text inline-flex items-center gap-1.5 self-start text-sm font-medium hover:underline"
      >
        <Import size={15} aria-hidden />
        Import Pokémon
        <ChevronDown
          size={15}
          aria-hidden
          className={open ? "rotate-180 transition-transform" : "transition-transform"}
        />
      </button>
      {open && (
        <div id={`${id}-panel`} className="border-border flex flex-col gap-3 rounded-xl border p-3">
          <label className="flex flex-col gap-1 text-sm font-medium sm:flex-row sm:items-center sm:gap-2">
            Party
            <select
              value={source.type}
              onChange={(e) => {
                setType(e.target.value as PartyType);
                setTicks(new Map());
              }}
              className="border-border bg-surface rounded-md border px-2 py-1.5 font-normal"
            >
              {sources.map((p) => (
                <option key={p.type} value={p.type}>
                  {partyTypeLabel(p.type)} Party ({p.members.length})
                </option>
              ))}
            </select>
          </label>
          <ul className="flex flex-col gap-1" aria-label={`${partyTypeLabel(source.type)} Party`}>
            {choices.map((c, i) => (
              <li key={i}>
                <label className="hover:bg-highlight/50 flex cursor-pointer items-center gap-3 rounded-md px-1 py-1">
                  <input
                    type="checkbox"
                    checked={ticked(i)}
                    onChange={(e) => setTicks((t) => new Map(t).set(i, e.target.checked))}
                    aria-label={`Import ${ownedName(c.pokemon, SIZE_FLAGS)}`}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <OwnedPokemonLabel pokemon={c.pokemon} />
                      <FlagBadges pokemon={c.pokemon} flags={PARTY_FLAGS} />
                    </span>
                    <span className="text-muted text-xs">
                      {[c.already && "Already in this party", detailsSummary(c.pokemon)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={button.save}
              disabled={picked.length === 0 || tooMany}
              onClick={() => {
                onImport(picked);
                setTicks(new Map());
                setOpen(false);
              }}
            >
              Add {picked.length} Pokémon
            </button>
            <span
              className={`text-sm ${tooMany ? "text-danger-text" : "text-muted"}`}
              role="status"
            >
              {tooMany
                ? `Only ${room} more fit. Untick ${picked.length - room}.`
                : `Room for ${room} more. Copies keep their tags and details; the ${partyTypeLabel(source.type)} party stays as it is.`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`${iconButton.plain} size-8`}
    >
      {children}
    </button>
  );
}

/** A one-line summary of a party for lists: "Mega Charizard, Ho-Oh". */
export const partySummary = (members: OwnedPokemonView[]) =>
  members.map((m) => ownedName(m, BATTLE_FLAGS)).join(", ");
