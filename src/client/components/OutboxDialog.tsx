"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";
import {
  hasDetails,
  NO_DETAILS,
  ownedKey,
  ownedPokemon,
  TRADE_FLAGS,
  type OwnedPokemon,
} from "@/lib/owned-pokemon";
import { QUANTITY_MAX, quantitySchema, TRADE_NOTE_MAX, tradeNoteSchema } from "@/lib/trade";
import { AddTradeFodderMutation, UpdateTradeFodderMutation } from "../operations";
import { Dialog } from "./Dialog";
import {
  FlagToggles,
  OwnedPokemonLabel,
  ownedName,
  toInput,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { detailsProblem, OwnedPokemonDetails } from "./OwnedPokemonDetails";
import { PokemonPicker, type PickedPokemon } from "./PokemonPicker";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

export type OutboxEntry = {
  id: string;
  accountId: string;
  quantity: number;
  note: string;
  pokemon: OwnedPokemonView;
};

type Account = { id: string; name: string };

/** What the dialog is doing: adding (to `accountId` first) or editing one entry. */
export type OutboxDialogMode =
  { kind: "add"; accountId: string } | { kind: "edit"; entry: OutboxEntry };

const FORM_ID = "outbox-form";

/**
 * Add a Pokémon an account will send to the main account, or edit one: tags, details (background
 * included), quantity and note. Adding one the account already has (same Pokémon and tags) adds to
 * it, and the dialog says so first. When editing, `onDelete` adds a Delete button (the page offers Undo).
 */
export function OutboxDialog({
  mode,
  accounts,
  entries,
  onClose,
  onDelete,
}: {
  mode: OutboxDialogMode | null;
  accounts: Account[];
  entries: OutboxEntry[];
  onClose: () => void;
  onDelete?: (entry: OutboxEntry) => void;
}) {
  const editing = mode?.kind === "edit" ? mode.entry : null;
  return (
    <Dialog
      open={!!mode}
      onClose={onClose}
      title={editing ? `Edit ${ownedName(editing.pokemon, TRADE_FLAGS)}` : "Add Pokémon to Outbox"}
      actions={
        <>
          {editing && onDelete && (
            <button
              type="button"
              className={`${button.danger} mr-auto`}
              onClick={() => onDelete(editing)}
            >
              Delete
            </button>
          )}
          <button type="button" className={button.cancel} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={FORM_ID} className={button.save}>
            {editing ? "Save" : "Add"}
          </button>
        </>
      }
    >
      {/* Keyed so each opening starts fresh. */}
      {mode && (
        <TradeForm
          key={editing ? editing.id : `add:${mode.kind === "add" ? mode.accountId : ""}`}
          mode={mode}
          accounts={accounts}
          entries={entries}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}

function TradeForm({
  mode,
  accounts,
  entries,
  onClose,
}: {
  mode: OutboxDialogMode;
  accounts: Account[];
  entries: OutboxEntry[];
  onClose: () => void;
}) {
  const editing = mode.kind === "edit" ? mode.entry : null;
  const [accountId, setAccountId] = useState(
    editing?.accountId ?? (mode.kind === "add" ? mode.accountId : ""),
  );
  const [picked, setPicked] = useState<PickedPokemon | null>(editing?.pokemon.pokemon ?? null);
  const [tags, setTags] = useState<OwnedPokemon>(
    editing ? toInput(editing.pokemon) : ownedPokemon(""),
  );
  const [quantity, setQuantity] = useState(String(editing?.quantity ?? 1));
  const [note, setNote] = useState(editing?.note ?? "");
  const [errors, setErrors] = useState<{
    pokemon?: string;
    quantity?: string;
    note?: string;
    details?: string;
  }>({});
  const [showDetails, setShowDetails] = useState(hasDetails(tags));
  const [add, adding] = useMutation(AddTradeFodderMutation);
  const [update, updating] = useMutation(UpdateTradeFodderMutation);
  const busy = adding.loading || updating.loading;
  const failure = adding.error ?? updating.error;

  const pokemonId = editing?.pokemon.pokemonId ?? picked?.id ?? "";
  const chosen = { ...tags, pokemonId };
  const accountName = accounts.find((a) => a.id === accountId)?.name ?? "";
  // Another entry of this account with the same Pokémon and tags: saving adds to it.
  const match = pokemonId
    ? entries.find(
        (e) =>
          e.accountId === accountId &&
          e.id !== editing?.id &&
          ownedKey(e.pokemon) === ownedKey(chosen),
      )
    : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const q = quantitySchema.safeParse(quantity.trim() === "" ? NaN : Number(quantity));
    const n = tradeNoteSchema.safeParse(note);
    const next = {
      pokemon: pokemonId ? undefined : "Pick a Pokémon",
      quantity: q.success ? undefined : q.error.issues[0]?.message,
      note: n.success ? undefined : n.error.issues[0]?.message,
      details: detailsProblem(tags) ?? undefined,
    };
    setErrors(next);
    if (next.details) setShowDetails(true);
    if (next.pokemon || next.details || !q.success || !n.success) return;
    try {
      if (editing) {
        await update({
          variables: { id: editing.id, pokemon: chosen, quantity: q.data, note: n.data },
        });
      } else {
        await add({ variables: { accountId, pokemon: chosen, quantity: q.data, note: n.data } });
      }
      onClose();
    } catch {
      // Shown from `failure`.
    }
  }

  const error = (text?: string) =>
    text ? <span className="text-danger-text">{text}</span> : undefined;

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure.message}</Alert>}

      {editing ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">
            Pokémon <span className="text-muted font-normal">({accountName})</span>
          </p>
          <OwnedPokemonLabel pokemon={editing.pokemon} />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="outbox-account" className="text-sm font-medium">
              Account
            </label>
            <select
              id="outbox-account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="border-border bg-field rounded-lg border px-3 py-2.5 text-base sm:text-sm"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <PokemonPicker
              label="Pokémon"
              value={picked}
              onChange={(p) => {
                setPicked(p);
                // Details belong to one Pokémon (its moves, its CP): start them again.
                setTags((t) => ({ ...t, ...NO_DETAILS }));
                if (p) setErrors((e) => ({ ...e, pokemon: undefined }));
              }}
            />
            {errors.pokemon && <p className="text-danger-text text-xs">{errors.pokemon}</p>}
          </div>
        </>
      )}

      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium" id="outbox-tags">
          Tags
        </p>
        <FlagToggles pokemon={tags} flags={TRADE_FLAGS} onChange={setTags} />
      </div>

      {pokemonId && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((v) => !v)}
            className="text-blue-text inline-flex items-center gap-1 self-start text-sm font-medium"
          >
            <ChevronDown
              size={15}
              aria-hidden
              className={showDetails ? "rotate-180 transition-transform" : "transition-transform"}
            />
            Details
          </button>
          {showDetails && (
            <OwnedPokemonDetails
              key={pokemonId}
              pokemon={{ ...tags, pokemonId, pokemon: picked }}
              onChange={(next) => setTags(toInput(next))}
            />
          )}
          {errors.details && <p className="text-danger-text text-xs">{errors.details}</p>}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <TextField
          label="Quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={QUANTITY_MAX}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          aria-invalid={!!errors.quantity}
          help={error(errors.quantity)}
        />
        <TextField
          label="Note"
          placeholder="IVs, event, who it's for"
          maxLength={TRADE_NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={!!errors.note}
          help={error(errors.note)}
        />
      </div>

      {match && (
        <p role="status" className="text-muted text-sm">
          {accountName} already has {match.quantity}{" "}
          {ownedName({ ...chosen, pokemon: match.pokemon.pokemon }, TRADE_FLAGS)}.{" "}
          {editing ? "Saving combines the two." : "Adding adds to those."}
        </p>
      )}
    </form>
  );
}
