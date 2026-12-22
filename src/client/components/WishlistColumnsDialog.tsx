"use client";

import { useMutation } from "@apollo/client/react";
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
import { GripVertical, Minus, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ownedKey, ownedPokemon, type OwnedPokemon } from "@/lib/owned-pokemon";
import {
  COLUMN_COUNT_MAX,
  COLUMN_LABEL_MAX,
  COLUMN_LIMIT,
  COLUMN_NOTE_MAX,
  WISHLIST_FLAGS,
  WISHLIST_TAG_LIMIT,
} from "@/lib/wishlist";
import {
  AddWishlistColumnMutation,
  CreateWishlistTagMutation,
  DeleteWishlistColumnMutation,
  DeleteWishlistTagMutation,
  ReorderWishlistColumnsMutation,
  UpdateWishlistColumnMutation,
  UpdateWishlistPageMutation,
  UpdateWishlistTagMutation,
} from "../operations";
import { wishlistColumnsHelp } from "../help/wishlist";
import {
  columnName,
  columnsOnPage,
  pageShows,
  pokemonName,
  tagsOfColumn,
  toColumn,
  type WishlistColumn,
  type WishlistPage,
  type WishlistTag,
} from "../wishlist-columns";
import { ConfirmDelete, Dialog } from "./Dialog";
import { TagChip, TagListbox } from "./NoteTags";
import { FlagToggles } from "./OwnedPokemon";
import { CostumePicker } from "./OwnedPokemonDetails";
import { PokemonAvatar } from "./PokemonBadges";
import { PokemonPicker, type PickedPokemon } from "./PokemonPicker";
import { TagEditor } from "./TagsManager";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";
import { slotsFor, type WishAccount } from "./WishBoxes";

/** "Ash", "Ash and Misty", "Ash, Misty and Brock", "Ash, Misty, Brock and 2 more". */
function listNames(names: string[]) {
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

const iconButton =
  "border-border text-foreground hover:bg-highlight grid size-8 shrink-0 place-items-center rounded-md border disabled:opacity-40 disabled:hover:bg-transparent";

const smallButton =
  "border-border hover:bg-highlight rounded-lg border px-3 py-1.5 text-sm font-medium " +
  "focus-visible:outline-brand-text focus-visible:outline-2 focus-visible:outline-offset-2";

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the list.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space or Enter to pick up the column, use the arrow keys to move it, " +
    "then Space or Enter again to drop it, or Escape to cancel.",
};

/**
 * Edit Columns: the columns of the page you're on (every column on the main Wishlist), in its
 * own order. Drag a column's grip to reorder; change its box count; Edit opens its Pokémon, tags,
 * name, note and column tags; Delete asks first (it clears every account's boxes for it). Below
 * are Add Column and the column tags. Saves as you go, so only Exit. Lowering a count asks first
 * when an account has the last box marked (`accounts`).
 */
export function WishlistColumnsDialog({
  open,
  columns,
  tags,
  page,
  accounts,
  sortNote,
  onClose,
}: {
  open: boolean;
  /** Every column, in the main order. */
  columns: WishlistColumn[];
  tags: readonly WishlistTag[];
  /** The page you're on (null: the main Wishlist). */
  page: WishlistPage | null;
  accounts: readonly WishAccount[];
  /** Said under the list when the table isn't in Your Order ("The table is sorted by Name"). */
  sortNote?: string | null;
  onClose: () => void;
}) {
  const [update] = useMutation(UpdateWishlistColumnMutation);
  const [reorder] = useMutation(ReorderWishlistColumnsMutation);
  const [remove, removing] = useMutation(DeleteWishlistColumnMutation);
  const [removeTag, removingTag] = useMutation(DeleteWishlistTagMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<WishlistColumn | null>(null);
  const [deletingTag, setDeletingTag] = useState<WishlistTag | null>(null);
  // Lowering a count that would delete marks: the column and the accounts that lose one.
  const [lowering, setLowering] = useState<{ column: WishlistColumn; names: string[] } | null>(
    null,
  );
  // The order just dropped, shown until the save comes back.
  const [pending, setPending] = useState<string[] | null>(null);

  const listed = columnsOnPage(page, columns, tags);
  const byId = new Map(listed.map((c) => [c.id, c]));
  const ordered = pending
    ? [
        ...pending.flatMap((id) => byId.get(id) ?? []),
        ...listed.filter((c) => !pending.includes(c.id)),
      ]
    : listed;

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  const fail = (what: string) => (err: Error) => setProblem(`Couldn't ${what}: ${err.message}`);

  function setCount(column: WishlistColumn, count: number) {
    setProblem(null);
    update({ variables: { id: column.id, count } }).catch(
      fail(`change ${columnName(column)}'s count`),
    );
  }

  /** −: at once, unless an account has the last box marked (Has, Replace or Not Needed). */
  function lower(column: WishlistColumn) {
    const last = column.count - 1;
    const names = accounts.filter((a) => slotsFor(a, column)[last] !== "NEED").map((a) => a.name);
    if (names.length === 0) setCount(column, last);
    else setLowering({ column, names });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = ordered.map((c) => c.id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    setProblem(null);
    setPending(next);
    reorder({ variables: { ids: next, pageId: page?.id ?? null } })
      .catch(fail("save the new order"))
      .finally(() => setPending(null));
  }

  async function confirmDelete() {
    if (!deleting) return;
    setProblem(null);
    try {
      await remove({ variables: { id: deleting.id } });
      setDeleting(null);
    } catch (err) {
      setDeleting(null);
      fail(`delete ${columnName(deleting)}`)(err as Error);
    }
  }

  const announce = (id: unknown) => {
    const c = byId.get(String(id));
    return c ? columnName(c) : "column";
  };
  const position = (id: unknown) => ordered.findIndex((c) => c.id === String(id)) + 1;

  return (
    <>
      <Dialog
        open={open && !deleting && !lowering && !deletingTag}
        onClose={onClose}
        title={page ? `Edit Columns: ${page.name}` : "Edit Columns"}
        help={wishlistColumnsHelp}
        wide
        actions={
          <button type="button" className={button.cancel} onClick={onClose}>
            Exit
          </button>
        }
      >
        <div className="flex flex-col gap-5">
          <p className="text-muted text-sm">
            Each column is a Pokémon and how many of it every account should have.{" "}
            {page
              ? "These are this page's columns, in its own order: drag to change it."
              : "Drag to change the order."}{" "}
            Saves as you go.
          </p>
          {problem && <Alert tone="error">{problem}</Alert>}

          {ordered.length === 0 ? (
            <p className="text-muted text-sm">
              {page && columns.length > 0
                ? "This page's filter doesn't pick any columns. Add one below, or edit the page."
                : "No columns yet. Add one below."}
            </p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
              accessibility={{
                screenReaderInstructions: SCREEN_READER_HELP,
                announcements: {
                  onDragStart: ({ active }) =>
                    `Picked up ${announce(active.id)}, position ${position(active.id)} of ${ordered.length}.`,
                  onDragOver: ({ active, over }) =>
                    over
                      ? `${announce(active.id)} moved to position ${position(over.id)} of ${ordered.length}.`
                      : `${announce(active.id)} is no longer over the list.`,
                  onDragEnd: ({ active, over }) =>
                    over
                      ? `Dropped ${announce(active.id)} at position ${position(over.id)} of ${ordered.length}.`
                      : `Dropped ${announce(active.id)}.`,
                  onDragCancel: ({ active }) => `Moving ${announce(active.id)} was cancelled.`,
                },
              }}
            >
              <SortableContext
                items={ordered.map((c) => c.id)}
                strategy={verticalListSortingStrategy}
              >
                <ol className="flex flex-col gap-2" aria-label="Columns">
                  {ordered.map((column) =>
                    editingId === column.id ? (
                      <li key={column.id} aria-label={columnName(column)}>
                        <ColumnForm
                          initial={column}
                          columns={columns}
                          tags={tags}
                          onDone={() => setEditingId(null)}
                        />
                      </li>
                    ) : (
                      <ColumnRow
                        key={column.id}
                        column={column}
                        tags={tags}
                        dragOff={editingId !== null}
                        onLower={() => lower(column)}
                        onRaise={() => setCount(column, column.count + 1)}
                        onEdit={() => setEditingId(column.id)}
                        onDelete={() => setDeleting(column)}
                      />
                    ),
                  )}
                </ol>
              </SortableContext>
            </DndContext>
          )}
          {sortNote && ordered.length > 1 && <p className="text-muted text-xs">{sortNote}</p>}

          {columns.length < COLUMN_LIMIT && (
            <AddColumn columns={columns} tags={tags} page={page} onProblem={setProblem} />
          )}

          <ColumnTags tags={tags} onDelete={setDeletingTag} />
        </div>
      </Dialog>
      <ConfirmDelete
        open={open && !!lowering}
        title={
          lowering ? `Delete ${columnName(lowering.column)} Box ${lowering.column.count}?` : ""
        }
        onCancel={() => setLowering(null)}
        onDelete={() => {
          if (lowering) setCount(lowering.column, lowering.column.count - 1);
          setLowering(null);
        }}
      >
        {lowering && (
          <>
            {listNames(lowering.names)} {lowering.names.length === 1 ? "has" : "have"} box{" "}
            {lowering.column.count} marked. Lowering the count to {lowering.column.count - 1}{" "}
            deletes {lowering.names.length === 1 ? "that mark" : "those marks"}.
          </>
        )}
      </ConfirmDelete>
      <ConfirmDelete
        open={!!deleting}
        title={deleting ? `Delete ${columnName(deleting)}?` : ""}
        onCancel={() => setDeleting(null)}
        onDelete={confirmDelete}
        busy={removing.loading}
      >
        This clears every account&apos;s boxes for it{page ? ", on every page" : ""}.
      </ConfirmDelete>
      <ConfirmDelete
        open={!!deletingTag}
        title="Delete Column Tag?"
        busy={removingTag.loading}
        onCancel={() => setDeletingTag(null)}
        onDelete={() => {
          if (!deletingTag) return;
          setProblem(null);
          removeTag({ variables: { id: deletingTag.id } })
            .catch(fail(`delete ${deletingTag.name}`))
            .finally(() => setDeletingTag(null));
        }}
      >
        &ldquo;{deletingTag?.name}&rdquo; will be taken off every column and out of every
        page&apos;s filter. It can&apos;t be undone.
      </ConfirmDelete>
    </>
  );
}

/** One column in the list: grip, picture, name and tags, count, Edit and Delete. */
function ColumnRow({
  column,
  tags,
  dragOff,
  onLower,
  onRaise,
  onEdit,
  onDelete,
}: {
  column: WishlistColumn;
  tags: readonly WishlistTag[];
  dragOff: boolean;
  onLower: () => void;
  onRaise: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const name = columnName(column);
  const chips = tagsOfColumn(column, tags);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.id, disabled: dragOff });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-label={name}
      className={
        "border-border bg-surface relative flex flex-wrap items-center gap-2 rounded-lg border p-2 " +
        (isDragging ? "z-10 shadow-lg" : "")
      }
    >
      <span className="flex min-w-0 flex-1 basis-48 items-center gap-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          // Not while dragging is off: they'd mark the button disabled for screen readers.
          {...(dragOff ? {} : { ...attributes, ...listeners })}
          aria-label={`Drag ${name}`}
          title="Drag to Reorder"
          disabled={dragOff}
          className="text-muted hover:text-foreground grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded disabled:cursor-default disabled:opacity-40 active:cursor-grabbing"
        >
          <GripVertical size={16} aria-hidden />
        </button>
        {column.pokemon.pokemon && (
          <PokemonAvatar pokemon={column.pokemon.pokemon} size={32} owned={column.pokemon} />
        )}
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-medium">{name}</span>
            {column.note && (
              <StickyNote
                size={13}
                className="text-muted shrink-0"
                aria-label={`Note: ${column.note}`}
              >
                <title>{column.note}</title>
              </StickyNote>
            )}
          </span>
          {(column.label || chips.length > 0) && (
            <span className="flex min-w-0 flex-wrap items-center gap-1">
              {column.label && (
                <span className="text-muted truncate text-xs">{pokemonName(column)}</span>
              )}
              {chips.map((t) => (
                <TagChip key={t.id} tag={t} className="text-[11px]" />
              ))}
            </span>
          )}
        </span>
      </span>
      <span className="flex items-center gap-1" role="group" aria-label={`${name} Count`}>
        <button
          type="button"
          className={iconButton}
          aria-label={`Fewer ${name}`}
          title="Fewer"
          disabled={column.count <= 1}
          onClick={onLower}
        >
          <Minus size={14} aria-hidden />
        </button>
        <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">
          {column.count}
        </span>
        <button
          type="button"
          className={iconButton}
          aria-label={`More ${name}`}
          title="More"
          disabled={column.count >= COLUMN_COUNT_MAX}
          onClick={onRaise}
        >
          <Plus size={14} aria-hidden />
        </button>
      </span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          className={iconButton}
          aria-label={`Edit ${name}`}
          title="Edit"
          onClick={onEdit}
        >
          <Pencil size={14} aria-hidden />
        </button>
        <button
          type="button"
          className={`${iconButton} text-danger-text`}
          aria-label={`Delete ${name}`}
          title="Delete"
          onClick={onDelete}
        >
          <Trash2 size={15} aria-hidden />
        </button>
      </span>
    </li>
  );
}

/** A column's Pokémon tags (shiny…) without the picked Pokémon, as the form keeps them. */
function tagsOf(column: WishlistColumn | undefined): OwnedPokemon {
  if (!column) return ownedPokemon("");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { pokemon: _picked, ...owned } = column.pokemon;
  return owned;
}

/**
 * A column's fields: Pokémon, Pokémon tags, (when adding) count, name, note and column tags.
 * With `initial` it edits that column (Save / Cancel); without, it's Add Column.
 */
function ColumnForm({
  initial,
  columns,
  tags,
  onDone,
  onAdded,
}: {
  initial?: WishlistColumn;
  columns: readonly WishlistColumn[];
  tags: readonly WishlistTag[];
  /** Editing: after Save or Cancel. */
  onDone?: () => void;
  /** Adding: the new column, once it's saved, and every column. */
  onAdded?: (column: WishlistColumn, all: WishlistColumn[]) => void;
}) {
  const editing = !!initial;
  const [picked, setPicked] = useState<PickedPokemon | null>(initial?.pokemon.pokemon ?? null);
  const [flags, setFlags] = useState<OwnedPokemon>(tagsOf(initial));
  const [count, setCount] = useState(1);
  const [label, setLabel] = useState(initial?.label ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [tagIds, setTagIds] = useState<string[]>([...(initial?.tagIds ?? [])]);
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [add, adding] = useMutation(AddWishlistColumnMutation);
  const [update, updating] = useMutation(UpdateWishlistColumnMutation);
  const busy = adding.loading || updating.loading;

  const chosen = { ...flags, pokemonId: picked?.id ?? "" };
  const duplicate = picked
    ? columns.find((c) => c.id !== initial?.id && ownedKey(c.pokemon) === ownedKey(chosen))
    : null;
  const idBase = initial ? `column-${initial.id}` : "new-column";

  function reset() {
    setPicked(null);
    setFlags(ownedPokemon(""));
    setCount(1);
    setLabel("");
    setNote("");
    setTagIds([]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!picked) {
      setMissing(true);
      return;
    }
    if (duplicate) return;
    setProblem(null);
    const fields = { label, note, tagIds };
    try {
      if (initial) {
        const samePokemon = ownedKey(initial.pokemon) === ownedKey(chosen);
        await update({
          variables: { id: initial.id, ...fields, ...(samePokemon ? {} : { pokemon: chosen }) },
        });
        onDone?.();
      } else {
        const result = await add({ variables: { pokemon: chosen, count, ...fields } });
        const all = (result.data?.addWishlistColumn.wishlistColumns ?? []).map(toColumn);
        const column = all.find((c) => ownedKey(c.pokemon) === ownedKey(chosen));
        reset();
        if (column) onAdded?.(column, all);
      }
    } catch (err) {
      setProblem((err as Error).message);
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={initial ? `Edit ${columnName(initial)}` : "Add Column"}
      className={
        editing
          ? "border-brand-text bg-surface flex flex-col gap-3 rounded-lg border-2 p-3"
          : "border-border flex flex-col gap-3 border-t pt-4"
      }
    >
      <h3 className="font-semibold">{initial ? `Edit ${columnName(initial)}` : "Add Column"}</h3>
      {problem && <Alert tone="error">{problem}</Alert>}
      <PokemonPicker
        label="Pokémon"
        value={picked}
        onChange={(p) => {
          setPicked(p);
          if (p) setMissing(false);
        }}
      />
      {missing && <p className="text-danger-text text-xs">Pick a Pokémon</p>}
      {/* The Pokémon search leaves costumes out: they're picked here. */}
      <CostumePicker
        pokemon={picked}
        onChange={setPicked}
        shiny={flags.shiny}
        labelClassName="text-sm font-medium"
      />
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Pokémon Tags</span>
        <FlagToggles pokemon={flags} onChange={setFlags} flags={WISHLIST_FLAGS} picked={picked} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Name"
          value={label}
          maxLength={COLUMN_LABEL_MAX}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={
            picked
              ? pokemonName({ id: "", count: 1, pokemon: { ...chosen, pokemon: picked } })
              : "The Pokémon's name"
          }
          help="Leave empty to use the Pokémon's name."
        />
        <TextField
          label="Note"
          value={note}
          maxLength={COLUMN_NOTE_MAX}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Shown on hover"
        />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {!editing && (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${idBase}-count`} className="text-sm font-medium">
              Count
            </label>
            <select
              id={`${idBase}-count`}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="border-border bg-field rounded-lg border px-3 py-2 text-base sm:text-sm"
            >
              {Array.from({ length: COLUMN_COUNT_MAX }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={`${idBase}-tags`} className="text-sm font-medium">
            Column Tags
          </label>
          <TagListbox
            id={`${idBase}-tags`}
            tags={tags}
            value={tagIds}
            onChange={setTagIds}
            label="Column Tags"
            emptyText="No column tags yet. Make one under Column Tags."
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {duplicate && (
          <p className="text-muted mr-auto text-sm" role="status">
            {columnName(duplicate)} is already a column.
          </p>
        )}
        {editing ? (
          <>
            <button type="button" className={button.cancel} onClick={onDone}>
              Cancel
            </button>
            <button type="submit" className={button.save} disabled={!!duplicate || busy}>
              Save
            </button>
          </>
        ) : (
          <button type="submit" className={button.save} disabled={!!duplicate || busy}>
            <Plus size={16} aria-hidden />
            Add
          </button>
        )}
      </div>
    </form>
  );
}

/**
 * Add Column. On a page whose filter wouldn't pick the new column, the column is put in the
 * page's filter, so it shows where it was added.
 */
function AddColumn({
  columns,
  tags,
  page,
  onProblem,
}: {
  columns: readonly WishlistColumn[];
  tags: readonly WishlistTag[];
  page: WishlistPage | null;
  onProblem: (problem: string) => void;
}) {
  const [updatePage] = useMutation(UpdateWishlistPageMutation);

  function putOnPage(column: WishlistColumn, all: readonly WishlistColumn[]) {
    if (!page || pageShows(page, column, { columns: all, tags })) return;
    updatePage({
      variables: {
        id: page.id,
        filter: [
          ...page.filter.map(({ kind, value }) => ({ kind, value })),
          { kind: "COLUMN" as const, value: column.id },
        ],
      },
    }).catch((err: Error) =>
      onProblem(`Couldn't put ${columnName(column)} on ${page.name}: ${err.message}`),
    );
  }

  return <ColumnForm columns={columns} tags={tags} onAdded={putOnPage} />;
}

/** The column tags: each with Edit and Delete, and New Tag. */
function ColumnTags({
  tags,
  onDelete,
}: {
  tags: readonly WishlistTag[];
  onDelete: (tag: WishlistTag) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [create] = useMutation(CreateWishlistTagMutation);
  const [update] = useMutation(UpdateWishlistTagMutation);
  const save = (tag: WishlistTag | null) => (name: string, color: string) =>
    tag
      ? update({ variables: { id: tag.id, name, color } })
      : create({ variables: { name, color } });
  const full = tags.length >= WISHLIST_TAG_LIMIT;

  return (
    <section className="border-border flex flex-col gap-3 border-t pt-4" aria-label="Column Tags">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Column Tags</h3>
          <p className="text-muted text-xs">
            Your own tags for columns (such as Legendary). Pages and the search can pick columns by
            them.
          </p>
        </div>
        <button
          type="button"
          className={smallButton}
          disabled={editing === "new" || full}
          onClick={() => setEditing("new")}
        >
          New Tag
        </button>
      </div>
      {editing === "new" && (
        <TagEditor
          tag={null}
          onSave={save(null)}
          onDone={() => setEditing(null)}
          placeholder="e.g. Legendary"
        />
      )}
      {tags.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Column Tags">
          {tags.map((tag) =>
            editing === tag.id ? (
              <li key={tag.id}>
                <TagEditor tag={tag} onSave={save(tag)} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li
                key={tag.id}
                className="border-border flex items-center gap-2 rounded-lg border px-2 py-1.5"
              >
                <TagChip tag={tag} className="min-w-0 text-sm" />
                <button
                  type="button"
                  className={`${smallButton} ml-auto`}
                  aria-label={`Edit ${tag.name}`}
                  onClick={() => setEditing(tag.id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={`${smallButton} text-danger-text`}
                  aria-label={`Delete ${tag.name}`}
                  onClick={() => onDelete(tag)}
                >
                  Delete
                </button>
              </li>
            ),
          )}
        </ul>
      ) : (
        editing !== "new" && <p className="text-muted text-sm">No column tags yet.</p>
      )}
    </section>
  );
}
