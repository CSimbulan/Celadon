"use client";

// Home's Currently Working On section: the owner's boards, each holding the notes pinned to it and,
// when it has a filter, the open notes that match. Notes drag (by their grip) within a board and
// between boards; dropping one pins it there. The rules are in src/lib/working-on.ts.

import { useMutation } from "@apollo/client/react";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisVertical, GripVertical, Plus } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type { NoteFieldsFragment, WorkingOnBoardFieldsFragment } from "@/gql/graphql";
import { HOME_SECTION_INFO } from "@/lib/home";
import { NOTE_TAB_INFO, NOTE_TABS, type NoteTab } from "@/lib/notes";
import {
  BOARD_NAME_MAX,
  boardInputSchema,
  boardsWithNotes,
  hasFilter,
  pinNeighbours,
  WORKING_ON_BOARD_LIMIT,
} from "@/lib/working-on";
import {
  CreateWorkingOnBoardMutation,
  DeleteWorkingOnBoardMutation,
  PinNoteMutation,
  SetWorkingOnBoardOrderMutation,
  UpdateWorkingOnBoardMutation,
} from "../operations";
import { workingOnBoardHelp } from "../help/home";
import { ConfirmDelete, Dialog } from "./Dialog";
import { Section } from "./HomeParts";
import { NoteItem } from "./Notes";
import { TagPicker, useNoteTags } from "./NoteTags";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

type Board = WorkingOnBoardFieldsFragment;
type Note = NoteFieldsFragment;
type Account = { id: string; name: string };
/** Each board's list of drag ids, in the order shown. */
type Lists = Record<string, string[]>;

// A note can show on several boards (as a filter match), so each copy has its own drag id.
const dragId = (boardId: string, noteId: string) => `${boardId}|${noteId}`;
const noteIdOf = (id: UniqueIdentifier) => String(id).split("|")[1] ?? "";
const boardIdOf = (id: UniqueIdentifier) => String(id).split("|")[0] ?? "";
const DROP_PREFIX = "board:";

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the page.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
// Instant: when an arrow key's move needs the page to scroll (boards stack on phones), a smooth
// scroll is still under way when the drop place is worked out, so the note stayed where it was.
const KEYBOARD = {
  coordinateGetter: sortableKeyboardCoordinates,
  scrollBehavior: "instant" as const,
};
const SCREEN_READER_HELP = {
  draggable:
    "To move a note, press Space or Enter on its grip, use the arrow keys to move it within or " +
    "between boards, then Space or Enter to drop it there, or Escape to cancel.",
};

const short = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);

/**
 * The Currently Working On section for `notes` (already narrowed to the side nav's filter).
 * `accounts` are all the owner's, for the board filter.
 */
export function WorkingOnSection({
  boards,
  notes,
  accounts,
  names,
}: {
  boards: readonly Board[];
  notes: readonly Note[];
  accounts: readonly Account[];
  names: ReadonlyMap<string, string>;
}) {
  const [pin] = useMutation(PinNoteMutation);
  const [setOrder] = useMutation(SetWorkingOnBoardOrderMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState<Board | "new" | null>(null);
  const [deleting, setDeleting] = useState<Board | null>(null);
  const [active, setActive] = useState<string | null>(null);
  // The lists while a note is dragged, then until its new place is saved.
  const [dragLists, setDragLists] = useState<Lists | null>(null);
  const [pending, setPending] = useState<Lists | null>(null);

  const withNotes = useMemo(() => boardsWithNotes(boards, notes), [boards, notes]);
  const byId = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);
  const settled: Lists = useMemo(
    () =>
      Object.fromEntries(
        withNotes.map(({ board, pinned, matches }) => [
          board.id,
          [...pinned, ...matches].map((n) => dragId(board.id, n.id)),
        ]),
      ),
    [withNotes],
  );
  const lists = dragLists ?? pending ?? settled;
  // Pinned on this board (as saved): the first board also holds notes whose board is gone.
  const pinnedHere = (noteId: string, boardId: string) =>
    withNotes.find((b) => b.board.id === boardId)?.pinned.some((n) => n.id === noteId) ?? false;

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  /** The board a drag id or board drop area is in, in `from`. */
  const boardOf = (id: UniqueIdentifier, from: Lists): string | null => {
    const key = String(id);
    if (key.startsWith(DROP_PREFIX)) return key.slice(DROP_PREFIX.length);
    return Object.keys(from).find((b) => from[b]!.includes(key)) ?? null;
  };

  function onDragStart({ active }: DragStartEvent) {
    setActive(String(active.id));
    setDragLists(lists);
    setProblem(null);
  }

  /** Over another board: the note moves into it, where the pointer is. */
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !dragLists) return;
    const from = boardOf(active.id, dragLists);
    const to = boardOf(over.id, dragLists);
    if (!from || !to || from === to) return;
    const id = String(active.id);
    const target = dragLists[to]!.filter((k) => k !== id);
    const at = target.indexOf(String(over.id));
    target.splice(at === -1 ? target.length : at, 0, id);
    setDragLists({ ...dragLists, [from]: dragLists[from]!.filter((k) => k !== id), [to]: target });
  }

  function endDrag() {
    setActive(null);
    setDragLists(null);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    let current = dragLists;
    endDrag();
    if (!over || !current) return;
    const id = String(active.id);
    const to = boardOf(over.id, current);
    const at = boardOf(id, current);
    if (!to || !at) return;
    let list = current[to]!;
    if (at !== to) {
      // Dropped on another board before it was moved there (a quick drag): put it where it landed.
      const place = list.indexOf(String(over.id));
      list = [...list];
      list.splice(place === -1 ? list.length : place, 0, id);
      current = { ...current, [at]: current[at]!.filter((k) => k !== id) };
    } else if (list.includes(String(over.id)) && over.id !== active.id) {
      list = arrayMove(list, list.indexOf(id), list.indexOf(String(over.id)));
    }
    const index = list.indexOf(id);
    const noteId = noteIdOf(id);
    const from = boardIdOf(id);
    // Dropped where it was.
    if (to === from && settled[from]!.indexOf(id) === index && pinnedHere(noteId, from)) return;
    // The other notes on the board (a copy of this one there as a match goes: this takes its place).
    const others = (keys: string[]) => keys.filter((k) => noteIdOf(k) !== noteId);
    const { beforeId, afterId } = pinNeighbours(
      others(list).map((k) => ({ id: noteIdOf(k), pinned: pinnedHere(noteIdOf(k), to) })),
      others(list.slice(0, index)).length,
    );
    const shown = list.filter((k) => k === id || noteIdOf(k) !== noteId);
    setPending({ ...current, [to]: shown });
    pin({ variables: { id: noteId, boardId: to, beforeId, afterId } })
      .catch((err: Error) => setProblem(`Couldn't move the note: ${err.message}`))
      .finally(() => setPending(null));
  }

  function move(board: Board, step: -1 | 1) {
    const ids = boards.map((b) => b.id);
    const from = ids.indexOf(board.id);
    setProblem(null);
    setOrder({ variables: { ids: arrayMove(ids, from, from + step) } }).catch((err: Error) =>
      setProblem(`Couldn't move the board: ${err.message}`),
    );
  }

  // What screen readers hear while moving a note.
  const nameOf = (id: UniqueIdentifier) =>
    `the note “${short(byId.get(noteIdOf(id))?.text ?? "")}”`;
  const placeOf = (id: UniqueIdentifier) => {
    const from = dragLists ?? lists;
    const board = boardOf(id, from);
    const name = boards.find((b) => b.id === board)?.name ?? "";
    const list = board ? from[board]! : [];
    const at = list.indexOf(String(id));
    return at === -1 ? `the ${name} board` : `position ${at + 1} of ${list.length} on ${name}`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${nameOf(active.id)} at ${placeOf(over.id)}.`
        : `Dropped ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  const dragged = active ? byId.get(noteIdOf(active)) : undefined;

  return (
    <Section
      id={HOME_SECTION_INFO.WORKING_ON.anchor}
      title={HOME_SECTION_INFO.WORKING_ON.label}
      extra={
        <button
          type="button"
          className={button.cancel}
          disabled={boards.length >= WORKING_ON_BOARD_LIMIT}
          title={
            boards.length >= WORKING_ON_BOARD_LIMIT
              ? `You can have at most ${WORKING_ON_BOARD_LIMIT} boards`
              : undefined
          }
          onClick={() => setEditing("new")}
        >
          <Plus size={16} aria-hidden />
          Add Board
        </button>
      }
    >
      {problem && <Alert tone="error">{problem}</Alert>}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={endDrag}
        accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_HELP }}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          {boards.map((board, i) => (
            <BoardCard
              key={board.id}
              board={board}
              ids={lists[board.id] ?? []}
              byId={byId}
              names={names}
              accounts={accounts}
              active={active}
              pinnedHere={(noteId) => pinnedHere(noteId, board.id)}
              first={i === 0}
              last={i === boards.length - 1}
              only={boards.length === 1}
              onEdit={() => setEditing(board)}
              onMove={(step) => move(board, step)}
              onDelete={() => setDeleting(board)}
            />
          ))}
        </div>
        <DragOverlay>
          {dragged && (
            <div
              aria-hidden
              className="bg-surface border-border flex w-[min(28rem,85vw)] items-start gap-2 rounded-lg border p-3 text-sm shadow-lg"
            >
              <GripVertical size={16} className="text-muted mt-0.5 shrink-0" />
              <span className="line-clamp-2 break-words">{dragged.text}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {editing && (
        <BoardDialog
          board={editing === "new" ? null : editing}
          accounts={accounts}
          onClose={() => setEditing(null)}
        />
      )}
      <DeleteBoard
        board={deleting}
        moveTo={boards.find((b) => b.id !== deleting?.id)?.name ?? ""}
        pinned={
          deleting ? (withNotes.find((b) => b.board.id === deleting.id)?.pinned.length ?? 0) : 0
        }
        onClose={() => setDeleting(null)}
      />
    </Section>
  );
}

/** "tagged Raid or Trade · on Battle Parties · for Ash · High priority", or null with no filter. */
function filterText(board: Board, tagName: (id: string) => string, accounts: readonly Account[]) {
  if (!hasFilter(board)) return null;
  const or = (list: string[]) => list.join(" or ");
  const parts: string[] = [];
  if (board.tagIds.length) parts.push(`tagged ${or(board.tagIds.map(tagName))}`);
  if (board.tabs.length) parts.push(`on ${or(board.tabs.map((t) => NOTE_TAB_INFO[t].label))}`);
  if (board.accountIds.length) {
    parts.push(
      `for ${or(board.accountIds.map((id) => accounts.find((a) => a.id === id)?.name ?? ""))}`,
    );
  }
  if (board.highOnly) parts.push("High priority");
  return parts.join(" · ");
}

function BoardCard({
  board,
  ids,
  byId,
  names,
  accounts,
  active,
  pinnedHere,
  first,
  last,
  only,
  onEdit,
  onMove,
  onDelete,
}: {
  board: Board;
  ids: string[];
  byId: ReadonlyMap<string, Note>;
  names: ReadonlyMap<string, string>;
  accounts: readonly Account[];
  active: string | null;
  pinnedHere: (noteId: string) => boolean;
  first: boolean;
  last: boolean;
  only: boolean;
  onEdit: () => void;
  onMove: (step: -1 | 1) => void;
  onDelete: () => void;
}) {
  const { setNodeRef } = useDroppable({ id: `${DROP_PREFIX}${board.id}` });
  const tags = useNoteTags();
  const filter = filterText(board, (id) => tags.find((t) => t.id === id)?.name ?? "", accounts);
  const shown = ids.filter((id) => byId.has(noteIdOf(id)));
  // Where the filter's notes start (pinned notes come first).
  const firstMatch = shown.find((id) => id !== active && !pinnedHere(noteIdOf(id)));
  const menuItem =
    "flex w-full rounded-md px-3 py-2 data-focus:bg-highlight data-disabled:opacity-50";

  return (
    <section
      aria-label={`${board.name} board`}
      className="border-border flex min-w-0 flex-col gap-2 rounded-xl border p-3"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold break-words">
            {board.name}{" "}
            <span className="text-muted font-normal">
              {shown.length} {shown.length === 1 ? "note" : "notes"}
            </span>
          </h3>
          {filter && <p className="text-muted mt-0.5 text-xs break-words">Matches: {filter}</p>}
        </div>
        <Menu>
          <MenuButton
            aria-label={`Board actions for ${board.name}`}
            className="text-muted hover:text-foreground hover:bg-highlight data-open:bg-highlight data-open:text-foreground grid size-7 shrink-0 cursor-pointer place-items-center rounded-md transition-colors"
          >
            <EllipsisVertical size={16} aria-hidden />
          </MenuButton>
          <MenuItems
            anchor="bottom end"
            className="border-border bg-surface z-40 mt-1 w-48 rounded-xl border p-1 text-sm shadow-lg outline-none"
          >
            <MenuItem>
              <button type="button" onClick={onEdit} className={menuItem}>
                Edit Board
              </button>
            </MenuItem>
            <MenuItem disabled={first}>
              <button type="button" onClick={() => onMove(-1)} className={menuItem}>
                Move Earlier
              </button>
            </MenuItem>
            <MenuItem disabled={last}>
              <button type="button" onClick={() => onMove(1)} className={menuItem}>
                Move Later
              </button>
            </MenuItem>
            <MenuItem disabled={only}>
              <button
                type="button"
                onClick={onDelete}
                className="text-danger-text flex w-full rounded-md px-3 py-2 data-disabled:opacity-50 data-focus:bg-red-100 dark:data-focus:bg-red-950"
              >
                Delete
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>
      <SortableContext id={board.id} items={shown} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          aria-label={`${board.name} notes`}
          className="flex min-h-16 flex-col gap-2"
        >
          {shown.map((id) => (
            <SortableNote
              key={id}
              id={id}
              note={byId.get(noteIdOf(id))!}
              boardId={board.id}
              accountName={names.get(byId.get(noteIdOf(id))!.accountId) ?? ""}
              matchesStart={id === firstMatch}
            />
          ))}
          {shown.length === 0 && (
            <li className="border-border text-muted rounded-lg border border-dashed p-3 text-center text-sm">
              {filter
                ? "No open notes match the filter. Pin notes or drag them here."
                : "Pin notes with their pin button, or drag them here."}
            </li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableNote({
  id,
  note,
  boardId,
  accountName,
  matchesStart,
}: {
  id: string;
  note: Note;
  boardId: string;
  accountName: string;
  matchesStart: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <>
      {matchesStart && (
        <li aria-hidden className="text-muted px-1 pt-1 text-xs font-medium">
          Matching the filter
        </li>
      )}
      <NoteItem
        note={note}
        accountName={accountName}
        pinTo={boardId}
        sortable={{
          ref: setNodeRef,
          style: {
            transform: CSS.Translate.toString(transform),
            transition,
            opacity: isDragging ? 0.4 : undefined,
          },
          handle: (
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`Move note: ${short(note.text)}`}
              title="Drag to Move"
              className="text-muted hover:text-foreground hover:bg-highlight -my-1 grid w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md active:cursor-grabbing"
            >
              <GripVertical size={16} aria-hidden />
            </button>
          ),
        }}
      />
    </>
  );
}

/** Add Board (no `board`) or Edit Board: its name and filter. */
function BoardDialog({
  board,
  accounts,
  onClose,
}: {
  board: Board | null;
  accounts: readonly Account[];
  onClose: () => void;
}) {
  const [create, { loading: creating }] = useMutation(CreateWorkingOnBoardMutation);
  const [update, { loading: updating }] = useMutation(UpdateWorkingOnBoardMutation);
  const [name, setName] = useState(board?.name ?? "");
  const [tagIds, setTagIds] = useState<string[]>(board ? [...board.tagIds] : []);
  const [tabs, setTabs] = useState<NoteTab[]>(board ? [...board.tabs] : []);
  const [accountIds, setAccountIds] = useState<string[]>(board ? [...board.accountIds] : []);
  const [highOnly, setHighOnly] = useState(board?.highOnly ?? false);
  const [problem, setProblem] = useState<string | null>(null);
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  async function save(event: FormEvent) {
    event.preventDefault();
    // Not sent in page order: keep the filter's accounts in the owner's order.
    const ordered = accounts.filter((a) => accountIds.includes(a.id)).map((a) => a.id);
    const input = { name, tagIds, tabs, accountIds: ordered, highOnly };
    const parsed = boardInputSchema.safeParse(input);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Check the board");
      return;
    }
    setProblem(null);
    try {
      if (board) await update({ variables: { id: board.id, input: parsed.data } });
      else await create({ variables: { input: parsed.data } });
      onClose();
    } catch (err) {
      setProblem((err as Error).message);
    }
  }

  const box = "accent-celadon-blue size-4 shrink-0";
  return (
    <Dialog
      open
      onClose={onClose}
      title={board ? "Edit Board" : "Add Board"}
      help={workingOnBoardHelp}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="working-on-board"
            className={button.save}
            disabled={creating || updating}
          >
            Save
          </button>
        </>
      }
    >
      <form id="working-on-board" onSubmit={save} noValidate className="flex flex-col gap-5">
        {problem && <Alert tone="error">{problem}</Alert>}
        <TextField
          label="Name"
          value={name}
          maxLength={BOARD_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold">Filter</legend>
          <p className="text-muted text-sm">
            Also show the open notes that match everything picked here. Pick nothing for a board of
            pinned notes only.
          </p>
          <TagPicker label="Tags" value={tagIds} onChange={setTagIds} />
          <div role="group" aria-labelledby="working-on-tabs" className="flex flex-col gap-2">
            <span id="working-on-tabs" className="text-sm font-medium">
              Tabs
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {NOTE_TABS.map((tab) => (
                <label key={tab} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={tabs.includes(tab)}
                    onChange={() => setTabs(toggle(tabs, tab))}
                    className={box}
                  />
                  {NOTE_TAB_INFO[tab].label}
                </label>
              ))}
            </div>
          </div>
          <div role="group" aria-labelledby="working-on-accounts" className="flex flex-col gap-2">
            <span id="working-on-accounts" className="text-sm font-medium">
              Accounts
            </span>
            <div className="border-border grid max-h-48 gap-2 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
              {accounts.map((account) => (
                <label key={account.id} className="flex min-w-0 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={accountIds.includes(account.id)}
                    onChange={() => setAccountIds(toggle(accountIds, account.id))}
                    className={box}
                  />
                  <span className="truncate">{account.name}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={highOnly}
              onChange={(e) => setHighOnly(e.target.checked)}
              className={box}
            />
            High priority only
          </label>
        </fieldset>
      </form>
    </Dialog>
  );
}

function DeleteBoard({
  board,
  moveTo,
  pinned,
  onClose,
}: {
  board: Board | null;
  moveTo: string;
  pinned: number;
  onClose: () => void;
}) {
  const [remove, { loading }] = useMutation(DeleteWorkingOnBoardMutation);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <ConfirmDelete
      open={!!board}
      title="Delete Board?"
      busy={loading}
      onCancel={() => {
        setProblem(null);
        onClose();
      }}
      onDelete={() => {
        if (!board) return;
        remove({ variables: { id: board.id } })
          .then(onClose)
          .catch((err: Error) => setProblem(err.message));
      }}
    >
      {problem && <Alert tone="error">{problem}</Alert>}
      The {board?.name} board will be deleted.{" "}
      {pinned > 0
        ? `Its ${pinned === 1 ? "pinned note moves" : `${pinned} pinned notes move`} to ${moveTo}.`
        : "No notes are pinned to it."}
    </ConfirmDelete>
  );
}
