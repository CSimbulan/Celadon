"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  DEFAULT_TAG_COLOR,
  NOTE_TAG_LIMIT,
  NOTE_TAG_NAME_MAX,
  noteTagNameSchema,
  tagTextColor,
} from "@/lib/notes";
import {
  CreateNoteTagMutation,
  DeleteNoteTagMutation,
  NoteTagsQuery,
  UpdateNoteTagMutation,
} from "../operations";
import { Loading } from "./Loading";
import { ColorPicker } from "./ColorPicker";
import { ConfirmDelete } from "./Dialog";
import { TagChip, type NoteTag } from "./NoteTags";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

const smallButton =
  "border-border hover:bg-highlight rounded-lg border px-3 py-1.5 text-sm font-medium " +
  "focus-visible:outline-brand-text focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * A tag's name and color being edited (`tag` null: a new one). Save or Cancel ends it. `onSave`
 * stores it (note tags here, Wishlist column tags in Edit Columns); its error shows in the form.
 */
export function TagEditor({
  tag,
  onSave,
  onDone,
  placeholder = "e.g. Raid",
}: {
  tag: Pick<NoteTag, "name" | "color"> | null;
  onSave: (name: string, color: string) => Promise<unknown>;
  onDone: () => void;
  placeholder?: string;
}) {
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color ?? DEFAULT_TAG_COLOR);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    const parsed = noteTagNameSchema.safeParse(name);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Check the name");
      return;
    }
    setBusy(true);
    try {
      await onSave(parsed.data, color);
      onDone();
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const preview = { name: name.trim() || "Tag", color, textColor: tagTextColor(color) };

  return (
    <form
      onSubmit={save}
      noValidate
      aria-label={tag ? `Edit ${tag.name}` : "New Tag"}
      className="border-border bg-surface flex flex-col gap-4 rounded-xl border p-4"
    >
      <TextField
        label="Name"
        value={name}
        maxLength={NOTE_TAG_NAME_MAX}
        autoFocus
        onChange={(e) => {
          setName(e.target.value);
          if (problem) setProblem(null);
        }}
        placeholder={placeholder}
      />
      <ColorPicker value={color} onChange={setColor} />
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted">Preview</span>
        <TagChip tag={preview} className="text-sm" />
      </div>
      {problem && <Alert tone="error">{problem}</Alert>}
      <div className="flex justify-end gap-2">
        <button type="button" className={button.cancel} onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className={button.save} disabled={busy}>
          Save
        </button>
      </div>
    </form>
  );
}

/** The Tags page: every note tag, to add, rename, recolor or delete. */
export function TagsManager() {
  const { data, loading, error } = useQuery(NoteTagsQuery);
  const [create] = useMutation(CreateNoteTagMutation);
  const [update] = useMutation(UpdateNoteTagMutation);
  const saveTag = (tag: NoteTag | null) => (name: string, color: string) =>
    tag
      ? update({ variables: { id: tag.id, name, color } })
      : create({ variables: { name, color } });
  const tags = data?.me.noteTags ?? [];
  // Which tag is open for editing: its id, "new", or none.
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<NoteTag | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [remove, removed] = useMutation(DeleteNoteTagMutation);
  const full = tags.length >= NOTE_TAG_LIMIT;

  if (error) return <Alert tone="error">Couldn&apos;t load your tags: {error.message}</Alert>;
  if (loading && !data) return <Loading label="Loading your tags" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted text-sm">
          {tags.length} of {NOTE_TAG_LIMIT} tags
        </p>
        <button
          type="button"
          className={button.save}
          disabled={editing === "new" || full}
          onClick={() => setEditing("new")}
        >
          <Plus size={16} aria-hidden />
          New Tag
        </button>
      </div>
      {problem && <Alert tone="error">{problem}</Alert>}
      {editing === "new" && (
        <TagEditor tag={null} onSave={saveTag(null)} onDone={() => setEditing(null)} />
      )}
      {tags.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Tags">
          {tags.map((tag) =>
            editing === tag.id ? (
              <li key={tag.id}>
                <TagEditor tag={tag} onSave={saveTag(tag)} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li
                key={tag.id}
                className="border-border bg-surface flex items-center gap-2 rounded-xl border px-3 py-2"
              >
                <TagChip tag={tag} className="min-w-0 text-sm" />
                <span className="text-muted ml-auto hidden font-mono text-xs sm:inline">
                  {tag.color}
                </span>
                <button
                  type="button"
                  className={`${smallButton} ml-auto sm:ml-2`}
                  aria-label={`Edit ${tag.name}`}
                  onClick={() => setEditing(tag.id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={`${smallButton} text-danger-text`}
                  aria-label={`Delete ${tag.name}`}
                  onClick={() => setDeleting(tag)}
                >
                  Delete
                </button>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className="border-border text-muted rounded-xl border border-dashed p-6 text-center text-sm">
          No tags yet. Add one with New Tag.
        </p>
      )}
      <ConfirmDelete
        open={!!deleting}
        title="Delete Tag?"
        busy={removed.loading}
        onCancel={() => setDeleting(null)}
        onDelete={() => {
          if (!deleting) return;
          setProblem(null);
          remove({ variables: { id: deleting.id } })
            .then(() => {
              if (editing === deleting.id) setEditing(null);
            })
            .catch((err: Error) => setProblem(err.message))
            .finally(() => setDeleting(null));
        }}
      >
        &ldquo;{deleting?.name}&rdquo; will be taken off every note that has it. It can&apos;t be
        undone.
      </ConfirmDelete>
    </div>
  );
}
