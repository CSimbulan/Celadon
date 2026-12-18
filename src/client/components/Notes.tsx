"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisVertical, Flag, Pin, Plus, X } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { NoteFieldsFragment } from "@/gql/graphql";
import { formatDueDate, formatShortDate } from "@/lib/format-date";
import {
  dueFromParts,
  dueParts,
  NOTE_MAX,
  NOTE_SUB_TABS,
  NOTE_TAB_INFO,
  NOTE_TABS,
  noteLinks,
  noteOnPage,
  noteTextSchema,
  subTabLabel,
  type DueParts,
  type NoteTab,
} from "@/lib/notes";
import { DASHBOARD_TABS } from "@/lib/tabs";
import {
  BattlePartiesQuery,
  CreateNoteMutation,
  DeleteNoteMutation,
  PinNoteMutation,
  UnpinNoteMutation,
  UpdateNoteMutation,
} from "../operations";
import { notesHelp } from "../help/notes";
import { ConfirmDelete, Dialog } from "./Dialog";
import { TagChip, TagPicker, useNoteTags } from "./NoteTags";
import { baseName } from "./OwnedPokemon";
import { Alert, button, CharCount, selectClass, textareaClass } from "./ui";

type Note = NoteFieldsFragment;

/** Whether a tab's page exists yet (so a note can link to it). */
const tabReady = (tab: NoteTab) =>
  DASHBOARD_TABS.some((t) => t.href === NOTE_TAB_INFO[tab].href && t.ready);

/** Which note boxes inside a dialog hold something not saved yet, by box id. */
type UnsavedRegistry = {
  report: (id: string, unsaved: boolean) => void;
  forget: (id: string) => void;
  any: () => boolean;
};

function newUnsavedRegistry(): UnsavedRegistry {
  const boxes = new Map<string, boolean>();
  return {
    report: (id, unsaved) => void boxes.set(id, unsaved),
    forget: (id) => void boxes.delete(id),
    any: () => [...boxes.values()].some(Boolean),
  };
}

const UnsavedNotesContext = createContext<UnsavedRegistry | null>(null);

/** Tells the dialog around this note box (if it guards unsaved notes) whether it's unsaved. */
export function useReportUnsaved(unsaved: boolean) {
  const registry = useContext(UnsavedNotesContext);
  const id = useId();
  // A layout effect, so a change made with flushSync is reported before the next line runs.
  useLayoutEffect(() => {
    if (!registry) return;
    registry.report(id, unsaved);
    return () => registry.forget(id);
  }, [registry, id, unsaved]);
}

/**
 * Collects what the note boxes inside `guard` report with `useReportUnsaved`: `anyUnsaved()` says
 * whether any holds something not saved yet. For a dialog with its own "Discard Changes?" (Add
 * Account); others use `useUnsavedNotesGuard`.
 */
export function useUnsavedNotes() {
  const [registry] = useState(newUnsavedRegistry);
  const guard = (children: ReactNode) => (
    <UnsavedNotesContext value={registry}>{children}</UnsavedNotesContext>
  );
  return { guard, anyUnsaved: registry.any };
}

/**
 * Keeps a dialog from throwing away a note that isn't saved yet (a new note typed but not added,
 * or an open edit with changes), or anything else that reports itself with `useReportUnsaved`.
 * Wrap the dialog's content in `guard`, close through `requestClose`, and put `confirm` inside the
 * dialog: it asks "Discard Changes?" first, saying `message`.
 */
export function useUnsavedNotesGuard(
  onClose: () => void,
  message = "A note you were writing hasn't been saved. It will be lost if you leave.",
) {
  const { guard, anyUnsaved } = useUnsavedNotes();
  const [confirming, setConfirming] = useState(false);
  const requestClose = useCallback(() => {
    if (anyUnsaved()) setConfirming(true);
    else onClose();
  }, [anyUnsaved, onClose]);
  const confirm = (
    <Dialog
      open={confirming}
      onClose={() => setConfirming(false)}
      title="Discard Changes?"
      actions={
        <>
          <button type="button" className={button.cancel} onClick={() => setConfirming(false)}>
            Keep Editing
          </button>
          <button
            type="button"
            className={button.danger}
            onClick={() => {
              setConfirming(false);
              onClose();
            }}
          >
            Discard
          </button>
        </>
      }
    >
      <p className="text-muted text-sm">{message}</p>
    </Dialog>
  );
  return { guard, requestClose, confirm };
}

/** "12 AM" … "11 PM" for each hour of the day. */
const HOURS = Array.from({ length: 24 }, (_, h) => ({
  value: h,
  label: `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`,
}));

/** The hour a due date gets when only its date has been picked. */
const DEFAULT_DUE_HOUR = 12;

/**
 * A due date: a date box and an hour list, with Clear. Empty (null) until a date is picked.
 */
function DueDateFields({
  id,
  value,
  onChange,
}: {
  id: string;
  value: DueParts | null;
  onChange: (next: DueParts | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor={id}>Due Date</label>
      <input
        id={id}
        type="date"
        value={value?.date ?? ""}
        onChange={(e) =>
          onChange(
            e.target.value ? { date: e.target.value, hour: value?.hour ?? DEFAULT_DUE_HOUR } : null,
          )
        }
        className={selectClass}
      />
      <select
        aria-label="Due Hour"
        value={value?.hour ?? DEFAULT_DUE_HOUR}
        disabled={!value}
        onChange={(e) => value && onChange({ ...value, hour: Number(e.target.value) })}
        className={`${selectClass} disabled:opacity-60`}
      >
        {HOURS.map((h) => (
          <option key={h.value} value={h.value}>
            {h.label}
          </option>
        ))}
      </select>
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-brand-text text-xs underline hover:decoration-2"
        >
          Clear
        </button>
      )}
    </div>
  );
}

/** A note being written: its text, whether it's high priority, its tags and its due date. */
export type NoteDraft = { text: string; high: boolean; tagIds: string[]; due: DueParts | null };

export const emptyNoteDraft = (): NoteDraft => ({ text: "", high: false, tagIds: [], due: null });

/** Whether a new note holds something that would be lost. Tags alone don't count: they stay on
 * purpose after a note is added. */
export const draftUnsaved = (draft: NoteDraft) =>
  draft.text.trim() !== "" || draft.high || draft.due !== null;

/** A draft's tags and due date as mutation variables. */
export const draftExtras = (draft: NoteDraft) => ({
  tagIds: draft.tagIds,
  dueAt: draft.due ? dueFromParts(draft.due) : null,
});

/** A draft emptied for the next note: the tags stay, for writing several of the same kind. */
const nextDraft = (draft: NoteDraft): NoteDraft => ({ ...draft, text: "", high: false, due: null });

/** The note's text checked, or why it can't be saved. */
function checkedText(draft: NoteDraft): { text: string } | { problem: string } {
  const parsed = noteTextSchema.safeParse(draft.text);
  return parsed.success
    ? { text: parsed.data }
    : { problem: parsed.error.issues[0]?.message ?? "Check the note" };
}

/** The fields of a new note (text, High priority, Tags, Due Date), controlled by the caller. */
function NoteDraftFields({
  id,
  draft,
  onChange,
}: {
  id: string;
  draft: NoteDraft;
  onChange: (next: NoteDraft) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Note
      </label>
      <textarea
        id={id}
        value={draft.text}
        onChange={(e) => onChange({ ...draft, text: e.target.value })}
        rows={4}
        maxLength={NOTE_MAX}
        placeholder="e.g. Work on this account first"
        aria-describedby={`${id}-count`}
        autoFocus
        className={textareaClass}
      />
      <CharCount id={`${id}-count`} length={draft.text.length} max={NOTE_MAX} />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.high}
            onChange={(e) => onChange({ ...draft, high: e.target.checked })}
            className="size-4"
          />
          High priority
        </label>
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor={`${id}-tags`}>Tags</label>
          <TagPicker
            id={`${id}-tags`}
            value={draft.tagIds}
            onChange={(tagIds) => onChange({ ...draft, tagIds })}
          />
        </div>
      </div>
      <DueDateFields
        id={`${id}-due`}
        value={draft.due}
        onChange={(due) => onChange({ ...draft, due })}
      />
    </div>
  );
}

/**
 * The Add Note dialog, on top of the dialog it's opened from: the note's fields, `hint` (when the
 * note saves differently from the dialog around it), and Cancel / Save. A click outside, Escape or
 * Cancel only closes it: the draft is the caller's, so reopening shows what was typed.
 */
function AddNoteDialog({
  open,
  draft,
  onChange,
  onSave,
  onClose,
  hint,
  problem,
  saving,
}: {
  open: boolean;
  draft: NoteDraft;
  onChange: (next: NoteDraft) => void;
  onSave: () => void;
  onClose: () => void;
  hint?: ReactNode;
  problem: string | null;
  saving?: boolean;
}) {
  const id = useId();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add Note"
      help={notesHelp}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={`${id}-form`} className={button.save} disabled={saving}>
            Save
          </button>
        </>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          // React passes a submit up through the dialog's portal: keep it from submitting a form
          // around the Add Note button (Add Account).
          event.stopPropagation();
          onSave();
        }}
        className="flex flex-col gap-3"
      >
        <NoteDraftFields id={`${id}-note`} draft={draft} onChange={onChange} />
        {problem && <Alert tone="error">{problem}</Alert>}
        {hint && <p className="text-muted text-xs">{hint}</p>}
      </form>
    </Dialog>
  );
}

function AddNoteOpener({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={`${button.cancel} w-fit`} onClick={onClick}>
      <Plus size={16} aria-hidden />
      Add Note
    </button>
  );
}

/**
 * An Add Note button that opens the Add Note dialog, to write a note on `accountId` for `tab`
 * (and `subTab`: a party type, Bulk), or on one Pokémon of that party if `ownedPokemonId` is
 * given. Save creates it straight away; `hint` says so where the dialog around it has its own Save.
 */
export function AddNoteButton({
  accountId,
  tab,
  subTab,
  ownedPokemonId,
  hint,
}: {
  accountId: string;
  tab: NoteTab;
  subTab?: string | null;
  ownedPokemonId?: string;
  hint?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyNoteDraft);
  const [problem, setProblem] = useState<string | null>(null);
  const [create, { loading }] = useMutation(CreateNoteMutation);
  useReportUnsaved(draftUnsaved(draft));

  async function save() {
    if (loading) return;
    const checked = checkedText(draft);
    if ("problem" in checked) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    try {
      await create({
        variables: {
          accountId,
          tab,
          text: checked.text,
          priority: draft.high ? "HIGH" : "NORMAL",
          ...draftExtras(draft),
          subTab: subTab ?? null,
          ownedPokemonId: ownedPokemonId ?? null,
        },
      });
    } catch (err) {
      setProblem((err as Error).message);
      return;
    }
    setDraft(nextDraft);
    setOpen(false);
  }

  return (
    <>
      <AddNoteOpener onClick={() => setOpen(true)} />
      <AddNoteDialog
        open={open}
        draft={draft}
        onChange={(next) => {
          setDraft(next);
          if (problem) setProblem(null);
        }}
        onSave={() => void save()}
        onClose={() => setOpen(false)}
        hint={hint}
        problem={problem}
        saving={loading}
      />
    </>
  );
}

/**
 * Notes written while something new is being made (an account, a Pokémon) and created along with
 * it: an Add Note button whose dialog adds each to a small list, with Remove on each. `hint` says
 * when they're saved.
 */
export function PendingNotes({
  notes,
  onChange,
  hint,
}: {
  notes: NoteDraft[];
  onChange: (next: NoteDraft[]) => void;
  hint: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyNoteDraft);
  const [problem, setProblem] = useState<string | null>(null);
  const tags = useNoteTags();
  useReportUnsaved(draftUnsaved(draft));

  function save() {
    const checked = checkedText(draft);
    if ("problem" in checked) {
      setProblem(checked.problem);
      return;
    }
    onChange([...notes, { ...draft, text: checked.text }]);
    setDraft(nextDraft);
    setOpen(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <AddNoteOpener onClick={() => setOpen(true)} />
      {notes.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Notes to Add">
          {notes.map((note, i) => (
            <li key={i} className="border-border flex items-start gap-2 rounded-lg border p-2">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm break-words whitespace-pre-wrap">{note.text}</p>
                {(note.high || note.tagIds.length > 0 || note.due) && (
                  <div className="text-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {tags
                      .filter((t) => note.tagIds.includes(t.id))
                      .map((t) => (
                        <TagChip key={t.id} tag={t} />
                      ))}
                    {note.due && (
                      <span className="text-foreground">
                        Finish by: {formatDueDate(dueFromParts(note.due))}
                      </span>
                    )}
                    {note.high && (
                      <span className="text-danger-text inline-flex items-center gap-1 font-semibold">
                        <Flag size={12} aria-hidden />
                        High priority
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label="Remove Note"
                title="Remove Note"
                onClick={() => onChange(notes.filter((_, j) => j !== i))}
                className="text-muted hover:text-foreground hover:bg-highlight grid size-7 shrink-0 cursor-pointer place-items-center rounded-md transition-colors"
              >
                <X size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddNoteDialog
        open={open}
        draft={draft}
        onChange={(next) => {
          setDraft(next);
          if (problem) setProblem(null);
        }}
        onSave={save}
        onClose={() => setOpen(false)}
        hint={hint}
        problem={problem}
      />
    </div>
  );
}

/** What Edit changes on a note: its text, due date, and where it is (tab, sub-tab, Pokémon). */
type NoteEdit = {
  text: string;
  due: DueParts | null;
  tab: NoteTab;
  subTab: string | null;
  pokemonId: string | null;
};

const editOf = (note: Note): NoteEdit => ({
  text: note.text,
  due: note.dueAt ? dueParts(note.dueAt) : null,
  tab: note.tab,
  subTab: note.subTab ?? null,
  pokemonId: note.ownedPokemonId ?? null,
});

const movedFrom = (draft: NoteEdit, saved: NoteEdit) =>
  draft.tab !== saved.tab || draft.subTab !== saved.subTab || draft.pokemonId !== saved.pokemonId;

/**
 * Where a note is, as breadcrumb links scoped to its account: "Battle Parties › Fire ›
 * Charizard" (the last opens that Pokémon's details) or just "Outbox".
 */
function NoteLocation({ note }: { note: Note }) {
  const pokemon = note.ownedPokemon ? baseName(note.ownedPokemon) : null;
  const links = noteLinks(note, pokemon);
  const ready = tabReady(note.tab);
  return (
    <>
      {links.map((link, i) => (
        <Fragment key={link.href}>
          {i > 0 && <span aria-hidden> › </span>}
          {ready ? (
            <Link href={link.href} className="underline hover:decoration-2">
              {link.label}
            </Link>
          ) : (
            link.label
          )}
        </Fragment>
      ))}
    </>
  );
}

/**
 * The Tab, Sub-Tab and (for a battle party) Pokémon dropdowns of a note being edited. Picking a
 * tab clears the sub-tab, and picking a sub-tab clears the Pokémon.
 */
function NoteLocationFields({
  accountId,
  draft,
  onChange,
}: {
  accountId: string;
  draft: NoteEdit;
  onChange: (next: NoteEdit) => void;
}) {
  const subTabs = NOTE_SUB_TABS[draft.tab];
  const partyType = draft.tab === "BATTLE" ? draft.subTab : null;
  // The party's Pokémon, only while a Battle note on a type is being edited.
  const { data } = useQuery(BattlePartiesQuery, { skip: !partyType });
  const members =
    data?.me.accounts
      .find((a) => a.id === accountId)
      ?.battleParties.find((p) => p.type === partyType)
      ?.members.filter((m): m is typeof m & { id: string } => !!m.id) ?? [];
  // A Pokémon the note is on but no longer in the party still shows, so it isn't dropped unasked.
  const missing = !!draft.pokemonId && !!data && !members.some((m) => m.id === draft.pokemonId);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <label className="flex items-center gap-2">
        Tab
        <select
          value={draft.tab}
          onChange={(e) =>
            onChange({ ...draft, tab: e.target.value as NoteTab, subTab: null, pokemonId: null })
          }
          className={selectClass}
        >
          {NOTE_TABS.map((t) => (
            <option key={t} value={t}>
              {NOTE_TAB_INFO[t].label}
            </option>
          ))}
        </select>
      </label>
      {subTabs && (
        <label className="flex items-center gap-2">
          Sub-Tab
          <select
            value={draft.subTab ?? ""}
            onChange={(e) =>
              onChange({ ...draft, subTab: e.target.value || null, pokemonId: null })
            }
            className={selectClass}
          >
            <option value="">None</option>
            {subTabs.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {partyType && (
        <label className="flex items-center gap-2">
          Pokémon
          <select
            value={draft.pokemonId ?? ""}
            onChange={(e) => onChange({ ...draft, pokemonId: e.target.value || null })}
            className={selectClass}
          >
            <option value="">None</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {baseName(m)}
              </option>
            ))}
            {missing && <option value={draft.pokemonId!}>Not in the party</option>}
          </select>
        </label>
      )}
    </div>
  );
}

/**
 * One note: a done checkbox, its text, tags, due date, priority and date, and a menu to edit
 * (text, due date, tab, sub-tab and Pokémon), change priority or delete it. `accountName` (in the
 * feed) shows which account and where it is (tab › sub-tab › Pokémon); `showTab` shows only where.
 */
/** What makes a NoteItem draggable (Home's Currently Working On). */
export type NoteSortable = {
  ref: Ref<HTMLLIElement>;
  style: CSSProperties;
  /** The grip that drags it, drawn before the Done box. */
  handle: ReactNode;
};

export function NoteItem({
  note,
  accountName,
  showTab,
  pinTo,
  sortable,
}: {
  note: Note;
  accountName?: string;
  showTab?: boolean;
  /** The board the pin button puts it on (default: the first board). */
  pinTo?: string;
  sortable?: NoteSortable;
}) {
  const [update] = useMutation(UpdateNoteMutation);
  const [pin] = useMutation(PinNoteMutation);
  const [unpin] = useMutation(UnpinNoteMutation);
  // The pin button changes straight away; it goes back if saving fails.
  const [pinnedShown, setPinnedShown] = useState<boolean | null>(null);
  const pinned = pinnedShown ?? !!note.pinBoardId;
  const [remove, { loading: deleting }] = useMutation(DeleteNoteMutation);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => editOf(note));
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const high = note.priority === "HIGH";
  // The checkbox and tags change straight away; they go back if saving fails.
  const [doneShown, setDoneShown] = useState<boolean | null>(null);
  const [tagsShown, setTagsShown] = useState<string[] | null>(null);
  // When the note was drawn, to tell whether its due date has passed.
  const [now] = useState(() => Date.now());
  const overdue = !!note.dueAt && !note.done && new Date(note.dueAt).getTime() < now;
  const saved = editOf(note);
  useReportUnsaved(
    editing &&
      (draft.text !== saved.text ||
        movedFrom(draft, saved) ||
        draft.due?.date !== saved.due?.date ||
        draft.due?.hour !== saved.due?.hour),
  );

  const change = (variables: {
    text?: string;
    priority?: "HIGH" | "NORMAL";
    tagIds?: string[];
    dueAt?: string | null;
    tab?: NoteTab;
    subTab?: string | null;
    ownedPokemonId?: string | null;
    done?: boolean;
  }) => {
    setProblem(null);
    return update({ variables: { id: note.id, ...variables } }).catch((err: Error) => {
      setProblem(err.message);
      throw err;
    });
  };

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    const parsed = noteTextSchema.safeParse(draft.text);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Check the note");
      return;
    }
    try {
      await change({
        text: parsed.data,
        dueAt: draft.due ? dueFromParts(draft.due) : null,
        // Where it is goes only when changed, so editing the text of a note whose Pokémon has left
        // the party doesn't trip over it.
        ...(movedFrom(draft, saved)
          ? { tab: draft.tab, subTab: draft.subTab, ownedPokemonId: draft.pokemonId }
          : {}),
      });
      setEditing(false);
    } catch {
      // shown from `problem`
    }
  }

  function togglePin() {
    const next = !pinned;
    setPinnedShown(next);
    setProblem(null);
    const saving = next
      ? pin({ variables: { id: note.id, boardId: pinTo ?? null } })
      : unpin({ variables: { id: note.id } });
    void saving.catch((err: Error) => setProblem(err.message)).finally(() => setPinnedShown(null));
  }

  return (
    <li
      ref={sortable?.ref}
      style={sortable?.style}
      className={
        "border-border flex gap-3 rounded-lg border p-3 " +
        // Opaque while it can be dragged over other notes.
        (sortable ? "bg-surface pl-1.5 " : "") +
        (high && !note.done ? "border-l-4 border-l-red-700 dark:border-l-red-400" : "")
      }
    >
      {sortable?.handle}
      <input
        type="checkbox"
        checked={doneShown ?? note.done}
        onChange={(e) => {
          setDoneShown(e.target.checked);
          void change({ done: e.target.checked })
            .catch(() => {})
            .finally(() => setDoneShown(null));
        }}
        aria-label="Done"
        className="mt-0.5 size-4 shrink-0"
      />
      <div className="min-w-0 flex-1">
        {(accountName || showTab) && (
          <p className="text-muted mb-0.5 text-xs">
            {accountName && (
              <>
                <span className="text-foreground font-semibold">{accountName}</span>
                {" · "}
              </>
            )}
            <NoteLocation note={note} />
          </p>
        )}
        {editing ? (
          <form onSubmit={saveEdit} noValidate className="flex flex-col gap-2">
            <textarea
              value={draft.text}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              rows={3}
              maxLength={NOTE_MAX}
              aria-label="Note text"
              aria-describedby={`note-${note.id}-count`}
              autoFocus
              className={textareaClass}
            />
            <CharCount id={`note-${note.id}-count`} length={draft.text.length} max={NOTE_MAX} />
            <DueDateFields
              id={`note-${note.id}-due`}
              value={draft.due}
              onChange={(due) => setDraft({ ...draft, due })}
            />
            <NoteLocationFields accountId={note.accountId} draft={draft} onChange={setDraft} />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={button.cancel}
                onClick={() => {
                  setDraft(editOf(note));
                  setEditing(false);
                  setProblem(null);
                }}
              >
                Cancel
              </button>
              <button type="submit" className={button.save}>
                Save
              </button>
            </div>
          </form>
        ) : (
          <p
            className={
              "text-sm break-words whitespace-pre-wrap " +
              (note.done ? "text-muted line-through" : "")
            }
          >
            {note.text}
          </p>
        )}
        <div className="text-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <TagPicker
            compact
            value={tagsShown ?? note.tags.map((t) => t.id)}
            onChange={(tagIds) => {
              setTagsShown(tagIds);
              void change({ tagIds })
                .catch(() => {})
                .finally(() => setTagsShown(null));
            }}
          />
          {note.dueAt && (
            <span className={overdue ? "text-danger-text font-semibold" : "text-foreground"}>
              Finish by: <time dateTime={note.dueAt}>{formatDueDate(note.dueAt)}</time>
              {overdue && <span className="sr-only"> (overdue)</span>}
            </span>
          )}
          {high && (
            <span className="inline-flex items-center gap-1 font-semibold text-danger-text">
              <Flag size={12} aria-hidden />
              High priority
            </span>
          )}
          <span>
            Created on: <time dateTime={note.createdAt}>{formatShortDate(note.createdAt)}</time>
          </span>
        </div>
        {problem && (
          <Alert tone="error" className="mt-2">
            {problem}
          </Alert>
        )}
      </div>
      {(pinned || !note.done) && (
        <button
          type="button"
          onClick={togglePin}
          aria-pressed={pinned}
          aria-label="Pin to Currently Working On"
          title={pinned ? "Unpin" : "Pin"}
          className={
            "hover:bg-highlight grid size-7 shrink-0 cursor-pointer place-items-center rounded-md transition-colors " +
            (pinned ? "text-brand-text" : "text-muted hover:text-foreground")
          }
        >
          <Pin size={16} aria-hidden className={pinned ? "fill-current" : ""} />
        </button>
      )}
      <Menu>
        <MenuButton
          aria-label="Note actions"
          className="text-muted hover:text-foreground hover:bg-highlight data-open:bg-highlight data-open:text-foreground grid size-7 shrink-0 cursor-pointer place-items-center rounded-md transition-colors"
        >
          <EllipsisVertical size={16} aria-hidden />
        </MenuButton>
        <MenuItems
          anchor="bottom end"
          className="border-border bg-surface z-40 mt-1 w-48 rounded-xl border p-1 text-sm shadow-lg outline-none"
        >
          <MenuItem>
            <button
              type="button"
              onClick={() => {
                setDraft(editOf(note));
                setEditing(true);
              }}
              className="flex w-full rounded-md px-3 py-2 data-focus:bg-highlight"
            >
              Edit
            </button>
          </MenuItem>
          <MenuItem>
            <button
              type="button"
              onClick={() => void change({ priority: high ? "NORMAL" : "HIGH" }).catch(() => {})}
              className="flex w-full rounded-md px-3 py-2 data-focus:bg-highlight"
            >
              {high ? "Mark Normal Priority" : "Mark High Priority"}
            </button>
          </MenuItem>
          <MenuItem>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex w-full rounded-md px-3 py-2 text-danger-text data-focus:bg-red-100 dark:data-focus:bg-red-950"
            >
              Delete
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>
      <ConfirmDelete
        open={confirmDelete}
        title="Delete Note?"
        busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onDelete={() => {
          remove({ variables: { id: note.id } }).catch((err: Error) => {
            setConfirmDelete(false);
            setProblem(err.message);
          });
        }}
      >
        &ldquo;{note.text.length > 80 ? `${note.text.slice(0, 80)}…` : note.text}&rdquo; will be
        deleted. It can&apos;t be undone.
      </ConfirmDelete>
    </li>
  );
}

type NotesAccount = { id: string; name: string; notes: Note[] };

/**
 * One account's notes for one tab (or one sub-tab of it: `subTab`, e.g. the Outbox's Bulk page),
 * with a form to add more, and a switch to show its notes from every tab (on by default on
 * General). Which notes count is `noteOnPage`. Changes save as you go, so the only button is
 * Exit; a note not saved yet asks before it's thrown away.
 */
export function NotesDialog({
  account,
  tab,
  subTab,
  onClose,
}: {
  account: NotesAccount | null;
  tab: NoteTab;
  subTab?: string | null;
  onClose: () => void;
}) {
  const sub = subTabLabel(tab, subTab);
  const { guard, requestClose, confirm } = useUnsavedNotesGuard(onClose);
  return (
    <Dialog
      open={!!account}
      onClose={requestClose}
      title={`${account?.name ?? ""} Notes · ${NOTE_TAB_INFO[tab].label}${sub ? ` › ${sub}` : ""}`}
      help={notesHelp}
      actions={
        <button type="button" className={button.cancel} onClick={requestClose}>
          Exit
        </button>
      }
    >
      {/* Keyed so the every-tab switch starts from the tab's default each time. */}
      {account &&
        guard(<AccountNotes key={account.id} account={account} tab={tab} subTab={subTab} />)}
      {confirm}
    </Dialog>
  );
}

function AccountNotes({
  account,
  tab,
  subTab,
}: {
  account: NotesAccount;
  tab: NoteTab;
  subTab?: string | null;
}) {
  const [allTabs, setAllTabs] = useState(tab === "GENERAL");
  // Notes on one party Pokémon are included too (on its party's type), and say which Pokémon.
  const notes = allTabs ? account.notes : account.notes.filter((n) => noteOnPage(n, tab, subTab));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex w-fit items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={allTabs}
            onChange={(e) => setAllTabs(e.target.checked)}
            className="accent-celadon-blue size-4"
          />
          Show notes from every tab
        </label>
        <AddNoteButton accountId={account.id} tab={tab} subTab={subTab} />
      </div>
      {notes.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Notes">
          {notes.map((note) => (
            // On a page holding several sub-tabs (the Battle Parties grid), each note says which.
            <NoteItem
              key={note.id}
              note={note}
              showTab={allTabs || (!subTab && !!note.subTab) || !!note.ownedPokemonId}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted text-sm">
          {allTabs ? "No notes yet." : "No notes on this tab yet."}
        </p>
      )}
    </div>
  );
}
