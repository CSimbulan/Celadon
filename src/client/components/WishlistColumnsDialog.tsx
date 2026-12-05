"use client";

import { useMutation } from "@apollo/client/react";
import { ChevronLeft, ChevronRight, Minus, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ownedKey, ownedPokemon, type OwnedPokemon } from "@/lib/owned-pokemon";
import { COLUMN_COUNT_MAX, COLUMN_LIMIT, WISHLIST_FLAGS } from "@/lib/wishlist";
import {
  AddWishlistColumnMutation,
  DeleteWishlistColumnMutation,
  MoveWishlistColumnMutation,
  UpdateWishlistColumnMutation,
} from "../operations";
import { wishlistColumnsHelp } from "../help/wishlist";
import { ConfirmDelete, Dialog } from "./Dialog";
import { FlagToggles, ownedName, type OwnedPokemonView } from "./OwnedPokemon";
import { PokemonAvatar } from "./PokemonBadges";
import { PokemonPicker, type PickedPokemon } from "./PokemonPicker";
import { Alert, button } from "./ui";
import { slotsFor, type WishAccount } from "./WishBoxes";

export type WishlistColumn = { id: string; count: number; pokemon: OwnedPokemonView };

/** "Ash", "Ash and Misty", "Ash, Misty and Brock", "Ash, Misty, Brock and 2 more". */
function listNames(names: string[]) {
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

export const columnName = (c: WishlistColumn) => ownedName(c.pokemon, WISHLIST_FLAGS);

const iconButton =
  "border-border text-foreground hover:bg-highlight grid size-8 shrink-0 place-items-center rounded-md border disabled:opacity-40 disabled:hover:bg-transparent";

/**
 * Edit Columns: each column's box count, its place (Move Left / Move Right) and Delete (asks
 * first: it clears every account's boxes for it), and Add Column. Saves as you go, so only Exit.
 * Lowering a count asks first when an account has the last box marked (`accounts`).
 */
export function WishlistColumnsDialog({
  open,
  columns,
  accounts,
  onClose,
}: {
  open: boolean;
  columns: WishlistColumn[];
  accounts: readonly WishAccount[];
  onClose: () => void;
}) {
  const [update] = useMutation(UpdateWishlistColumnMutation);
  const [move] = useMutation(MoveWishlistColumnMutation);
  const [remove, removing] = useMutation(DeleteWishlistColumnMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<WishlistColumn | null>(null);
  // Lowering a count that would delete marks: the column and the accounts that lose one.
  const [lowering, setLowering] = useState<{ column: WishlistColumn; names: string[] } | null>(
    null,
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

  function shift(index: number, by: -1 | 1) {
    const column = columns[index]!;
    const rest = columns.filter((c) => c.id !== column.id);
    const at = index + by;
    setProblem(null);
    move({
      variables: {
        id: column.id,
        beforeId: rest[at - 1]?.id ?? null,
        afterId: rest[at]?.id ?? null,
      },
    }).catch(fail(`move ${columnName(column)}`));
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

  return (
    <>
      <Dialog
        open={open && !deleting && !lowering}
        onClose={onClose}
        title="Edit Columns"
        help={wishlistColumnsHelp}
        actions={
          <button type="button" className={button.cancel} onClick={onClose}>
            Exit
          </button>
        }
      >
        <div className="flex flex-col gap-5">
          <p className="text-muted text-sm">
            Each column is a Pokémon and how many of it every account should have. Saves as you go.
          </p>
          {problem && <Alert tone="error">{problem}</Alert>}

          {columns.length === 0 ? (
            <p className="text-muted text-sm">No columns yet. Add one below.</p>
          ) : (
            <ol className="flex flex-col gap-2" aria-label="Columns">
              {columns.map((column, i) => {
                const name = columnName(column);
                return (
                  <li
                    key={column.id}
                    aria-label={name}
                    className="border-border flex flex-wrap items-center gap-2 rounded-lg border p-2"
                  >
                    <span className="flex min-w-0 flex-1 basis-40 items-center gap-2">
                      {column.pokemon.pokemon && (
                        <PokemonAvatar
                          pokemon={column.pokemon.pokemon}
                          size={32}
                          shiny={column.pokemon.shiny}
                        />
                      )}
                      <span className="truncate text-sm font-medium">{name}</span>
                    </span>
                    <span
                      className="flex items-center gap-1"
                      role="group"
                      aria-label={`${name} Count`}
                    >
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`Fewer ${name}`}
                        title="Fewer"
                        disabled={column.count <= 1}
                        onClick={() => lower(column)}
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
                        onClick={() => setCount(column, column.count + 1)}
                      >
                        <Plus size={14} aria-hidden />
                      </button>
                    </span>
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`Move ${name} Left`}
                        title="Move Left"
                        disabled={i === 0}
                        onClick={() => shift(i, -1)}
                      >
                        <ChevronLeft size={16} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`Move ${name} Right`}
                        title="Move Right"
                        disabled={i === columns.length - 1}
                        onClick={() => shift(i, 1)}
                      >
                        <ChevronRight size={16} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={`${iconButton} text-danger-text`}
                        aria-label={`Delete ${name}`}
                        title="Delete"
                        onClick={() => setDeleting(column)}
                      >
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {columns.length < COLUMN_LIMIT && <AddColumn columns={columns} />}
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
        This clears every account&apos;s boxes for it.
      </ConfirmDelete>
    </>
  );
}

function AddColumn({ columns }: { columns: WishlistColumn[] }) {
  const [picked, setPicked] = useState<PickedPokemon | null>(null);
  const [tags, setTags] = useState<OwnedPokemon>(ownedPokemon(""));
  const [count, setCount] = useState(1);
  const [missing, setMissing] = useState(false);
  const [add, adding] = useMutation(AddWishlistColumnMutation);

  const chosen = { ...tags, pokemonId: picked?.id ?? "" };
  const duplicate = picked ? columns.find((c) => ownedKey(c.pokemon) === ownedKey(chosen)) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (adding.loading) return;
    if (!picked) {
      setMissing(true);
      return;
    }
    if (duplicate) return;
    try {
      await add({ variables: { pokemon: chosen, count } });
      setPicked(null);
      setTags(ownedPokemon(""));
      setCount(1);
    } catch {
      // Shown from `adding.error`.
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Add Column"
      className="border-border flex flex-col gap-3 border-t pt-4"
    >
      <h3 className="font-semibold">Add Column</h3>
      {adding.error && <Alert tone="error">{adding.error.message}</Alert>}
      <PokemonPicker
        label="Pokémon"
        value={picked}
        onChange={(p) => {
          setPicked(p);
          if (p) setMissing(false);
        }}
      />
      {missing && <p className="text-danger-text text-xs">Pick a Pokémon</p>}
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Tags</span>
        <FlagToggles pokemon={tags} onChange={setTags} flags={WISHLIST_FLAGS} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="wishlist-count" className="text-sm font-medium">
            Count
          </label>
          <select
            id="wishlist-count"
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
        <button type="submit" className={button.save} disabled={!!duplicate || adding.loading}>
          <Plus size={16} aria-hidden />
          Add
        </button>
      </div>
      {duplicate && (
        <p className="text-muted text-sm" role="status">
          {columnName(duplicate)} is already a column.
        </p>
      )}
    </form>
  );
}
