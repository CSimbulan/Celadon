"use client";

import { useMutation } from "@apollo/client/react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisVertical, Flag } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import type { NoteFieldsFragment } from "@/gql/graphql";
import { formatShortDate } from "@/lib/format-date";
import {
  DEFAULT_NOTE_CATEGORY,
  NOTE_CATEGORIES,
  NOTE_CATEGORY_INFO,
  NOTE_MAX,
  NOTE_TAB_INFO,
  noteTextSchema,
  type NoteCategory,
  type NoteTab,
} from "@/lib/notes";
import { DASHBOARD_TABS } from "@/lib/tabs";
import { CreateNoteMutation, DeleteNoteMutation, UpdateNoteMutation } from "../operations";
import { ConfirmDelete, Dialog } from "./Dialog";
import { Alert, button } from "./ui";

type Note = NoteFieldsFragment;

/** The categories as <option>s, each in its own colors (for a `category-options` select). */
const categoryOptions = NOTE_CATEGORIES.map((c) => (
  <option
    key={c}
    value={c}
    // The blank default shows nothing; screen readers still hear a name for it.
    aria-label={NOTE_CATEGORY_INFO[c].label ? undefined : "No Category"}
    style={
      {
        "--option-bg": NOTE_CATEGORY_INFO[c].background,
        "--option-text": NOTE_CATEGORY_INFO[c].text,
      } as CSSProperties
    }
  >
    {NOTE_CATEGORY_INFO[c].label}
  </option>
));

/** Whether a tab's page exists yet (so a note can link to it). */
const tabReady = (tab: NoteTab) =>
  DASHBOARD_TABS.some((t) => t.href === NOTE_TAB_INFO[tab].href && t.ready);

const textareaClass =
  "border-border bg-field focus:border-brand-text focus:ring-brand/30 w-full rounded-lg border px-3 py-2 text-base outline-none focus:ring-2 sm:text-sm";

const selectClass =
  "border-border bg-field focus:border-brand-text focus:ring-brand/30 rounded-lg border px-2 py-1.5 text-sm outline-none focus:ring-2";

/** A note being written: its text, whether it's high priority, and its category. */
export type NoteDraft = { text: string; high: boolean; category: NoteCategory };

export const emptyNoteDraft = (): NoteDraft => ({
  text: "",
  high: false,
  category: DEFAULT_NOTE_CATEGORY,
});

/**
 * The fields of a new note (text, High priority, Category), controlled by the caller. `action` sits
 * at the end of the options row (AddNoteForm's Add Note button).
 */
export function NoteDraftFields({
  id,
  draft,
  onChange,
  problem,
  action,
}: {
  id: string;
  draft: NoteDraft;
  onChange: (next: NoteDraft) => void;
  problem?: string | null;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        New Note
      </label>
      <textarea
        id={id}
        value={draft.text}
        onChange={(e) => onChange({ ...draft, text: e.target.value })}
        rows={3}
        maxLength={NOTE_MAX}
        placeholder="e.g. Work on this account first"
        className={textareaClass}
      />
      {problem && <Alert tone="error">{problem}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
          <label className="flex items-center gap-2 text-sm">
            Category
            <select
              value={draft.category}
              onChange={(e) => onChange({ ...draft, category: e.target.value as NoteCategory })}
              style={{
                background: NOTE_CATEGORY_INFO[draft.category].background,
                color: NOTE_CATEGORY_INFO[draft.category].text,
              }}
              className={`white-options category-options ${selectClass} min-w-16`}
            >
              {categoryOptions}
            </select>
          </label>
        </div>
        {action}
      </div>
    </div>
  );
}

/** A form to write a new note on `accountId` for `tab`, or on one Pokémon if `ownedPokemonId` is
 * given. */
export function AddNoteForm({
  accountId,
  tab,
  ownedPokemonId,
}: {
  accountId: string;
  tab: NoteTab;
  ownedPokemonId?: string;
}) {
  const [draft, setDraft] = useState(emptyNoteDraft);
  const [problem, setProblem] = useState<string | null>(null);
  const [create, { loading }] = useMutation(CreateNoteMutation);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = noteTextSchema.safeParse(draft.text);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Check the note");
      return;
    }
    setProblem(null);
    const sent = draft;
    // Clear straight away, so the next note can be typed while this one saves (clearing after
    // the save would wipe it). If the save fails, the note comes back unless something new was
    // typed meanwhile. The category stays, for writing several of the same kind.
    setDraft((d) => ({ ...d, text: "", high: false }));
    try {
      await create({
        variables: {
          accountId,
          tab,
          text: parsed.data,
          priority: sent.high ? "HIGH" : "NORMAL",
          category: sent.category,
          ownedPokemonId: ownedPokemonId ?? null,
        },
      });
    } catch (err) {
      setDraft((current) => (current.text ? current : sent));
      setProblem((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <NoteDraftFields
        id={`note-${accountId}-${tab}`}
        draft={draft}
        onChange={(next) => {
          setDraft(next);
          if (problem) setProblem(null);
        }}
        problem={problem}
        action={
          <button type="submit" className={button.save} disabled={loading}>
            Add Note
          </button>
        }
      />
    </form>
  );
}

/**
 * One note: a done checkbox, its text, priority and date, and a menu to edit, change priority
 * or delete it. `accountName` (in the feed) shows which account and tab it belongs to.
 */
export function NoteItem({ note, accountName }: { note: Note; accountName?: string }) {
  const [update] = useMutation(UpdateNoteMutation);
  const [remove, { loading: deleting }] = useMutation(DeleteNoteMutation);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.text);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const high = note.priority === "HIGH";
  // The checkbox ticks straight away; it goes back if saving fails.
  const [doneShown, setDoneShown] = useState<boolean | null>(null);
  const tab = NOTE_TAB_INFO[note.tab];

  const change = (variables: {
    text?: string;
    priority?: "HIGH" | "NORMAL";
    category?: NoteCategory;
    done?: boolean;
  }) => {
    setProblem(null);
    return update({ variables: { id: note.id, ...variables } }).catch((err: Error) => {
      setProblem(err.message);
      throw err;
    });
  };

  async function saveText(event: FormEvent) {
    event.preventDefault();
    const parsed = noteTextSchema.safeParse(draft);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Check the note");
      return;
    }
    try {
      await change({ text: parsed.data });
      setEditing(false);
    } catch {
      // shown from `problem`
    }
  }

  return (
    <li
      className={
        "border-border flex gap-3 rounded-lg border p-3 " +
        (high && !note.done ? "border-l-4 border-l-red-700 dark:border-l-red-400" : "")
      }
    >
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
        {accountName && (
          <p className="text-muted mb-0.5 text-xs">
            <span className="text-foreground font-semibold">{accountName}</span>
            {" · "}
            {tabReady(note.tab) ? (
              <Link href={tab.href} className="underline">
                {tab.label}
              </Link>
            ) : (
              tab.label
            )}
          </p>
        )}
        {editing ? (
          <form onSubmit={saveText} noValidate className="flex flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              maxLength={NOTE_MAX}
              aria-label="Note text"
              autoFocus
              className={textareaClass}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={button.cancel}
                onClick={() => {
                  setDraft(note.text);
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
        <p className="text-muted mt-1 flex flex-wrap items-center gap-2 text-xs">
          <select
            value={note.category}
            onChange={(e) =>
              void change({ category: e.target.value as NoteCategory }).catch(() => {})
            }
            aria-label="Category"
            style={{
              background: NOTE_CATEGORY_INFO[note.category].background,
              color: NOTE_CATEGORY_INFO[note.category].text,
            }}
            className="white-options category-options min-w-10 rounded-full border-transparent px-2 py-0.5 text-xs font-medium"
          >
            {categoryOptions}
          </select>
          {high && (
            <span className="inline-flex items-center gap-1 font-semibold text-danger-text">
              <Flag size={12} aria-hidden />
              High priority
            </span>
          )}
          <time dateTime={note.createdAt}>{formatShortDate(note.createdAt)}</time>
        </p>
        {problem && (
          <Alert tone="error" className="mt-2">
            {problem}
          </Alert>
        )}
      </div>
      <Menu>
        <MenuButton
          aria-label="Note actions"
          className="text-muted hover:text-foreground grid size-7 shrink-0 place-items-center rounded-md"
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
                setDraft(note.text);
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

/**
 * One account's notes for one tab, with a form to add more. Changes save as you go, so the only
 * button is Exit.
 */
export function NotesDialog({
  account,
  tab,
  onClose,
}: {
  account: { id: string; name: string; notes: Note[] } | null;
  tab: NoteTab;
  onClose: () => void;
}) {
  // The account's own notes: ones on a single Pokémon belong to that Pokémon.
  const notes = account?.notes.filter((n) => n.tab === tab && !n.ownedPokemonId) ?? [];
  return (
    <Dialog
      open={!!account}
      onClose={onClose}
      title={`${account?.name ?? ""} Notes · ${NOTE_TAB_INFO[tab].label}`}
      actions={
        <button type="button" className={button.cancel} onClick={onClose}>
          Exit
        </button>
      }
    >
      {account && (
        <div className="flex flex-col gap-4">
          <AddNoteForm accountId={account.id} tab={tab} />
          {notes.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Notes">
              {notes.map((note) => (
                <NoteItem key={note.id} note={note} />
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm">No notes on this tab yet.</p>
          )}
        </div>
      )}
    </Dialog>
  );
}
