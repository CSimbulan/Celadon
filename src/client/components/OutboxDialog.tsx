"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";
import {
  detailsShape,
  hasDetails,
  NO_DETAILS,
  ownedKey,
  ownedPokemon,
  setBackground,
  TRADE_FLAGS,
  type OwnedPokemon,
} from "@/lib/owned-pokemon";
import { QUANTITY_MAX, quantitySchema, TRADE_NOTE_MAX, tradeNoteSchema } from "@/lib/trade";
import {
  AddBulkTradeFodderMutation,
  AddTradeFodderMutation,
  UpdateBulkTradeFodderMutation,
  UpdateTradeFodderMutation,
} from "../operations";
import { outboxPokemonHelp } from "../help/outbox";
import { Dialog } from "./Dialog";
import {
  FlagToggles,
  OwnedPokemonLabel,
  ownedName,
  toInput,
  type OwnedPokemonView,
} from "./OwnedPokemon";
import { detailsProblem, OwnedPokemonDetails, workedOutCp } from "./OwnedPokemonDetails";
import { PokemonPicker, type PickedPokemon } from "./PokemonPicker";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

export type OutboxEntry = {
  id: string;
  accountId: string;
  quantity: number;
  note: string;
  /** When it was added (ISO), and its place in the account's own order once dragged. */
  createdAt: string;
  position: number | null;
  pokemon: OwnedPokemonView;
};

type Account = { id: string; name: string };

/** What the dialog is doing: adding (to `accountId` first) or editing one entry. */
export type OutboxDialogMode =
  { kind: "add"; accountId: string } | { kind: "edit"; entry: OutboxEntry };

const FORM_ID = "outbox-form";

/** The Bulk page's documents return the bulk entries under the same name, so they type the same. */
const ADD = {
  regular: AddTradeFodderMutation,
  bulk: AddBulkTradeFodderMutation as typeof AddTradeFodderMutation,
};
const UPDATE = {
  regular: UpdateTradeFodderMutation,
  bulk: UpdateBulkTradeFodderMutation as typeof UpdateTradeFodderMutation,
};

/**
 * Add a Pokémon an account will send to the main account, or edit one: tags, details (background
 * included), quantity and note. Adding one the account already has (same Pokémon and tags) adds to
 * it, and the dialog says so first. When editing, `onDelete` adds a Delete button (the page offers Undo).
 * `bulk` (the Bulk page) saves bulk entries and has the Level up front, beside Quantity.
 */
export function OutboxDialog({
  mode,
  accounts,
  entries,
  onClose,
  onDelete,
  bulk = false,
}: {
  mode: OutboxDialogMode | null;
  accounts: Account[];
  entries: OutboxEntry[];
  onClose: () => void;
  onDelete?: (entry: OutboxEntry) => void;
  bulk?: boolean;
}) {
  const editing = mode?.kind === "edit" ? mode.entry : null;
  return (
    <Dialog
      open={!!mode}
      onClose={onClose}
      title={
        editing
          ? `Edit ${ownedName(editing.pokemon, TRADE_FLAGS)}`
          : bulk
            ? "Add Bulk Pokémon"
            : "Add Pokémon to Outbox"
      }
      help={outboxPokemonHelp(!!bulk)}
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
          bulk={bulk}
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
  bulk,
}: {
  mode: OutboxDialogMode;
  accounts: Account[];
  entries: OutboxEntry[];
  onClose: () => void;
  bulk: boolean;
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
    level?: string;
    quantity?: string;
    note?: string;
    details?: string;
  }>({});
  // Bulk only: the Level box up front, kept apart from Details (whose own Level box is hidden).
  const [levelText, setLevelText] = useState(tags.level?.toString() ?? "");
  const [seenLevel, setSeenLevel] = useState(tags.level);
  // Remounts Details when the level changes up front, so its worked-out CP follows.
  const [detailsKey, setDetailsKey] = useState(0);
  // A CP typed in Details can work out the level: show it up front too.
  // (Object.is, as a half-typed level can be NaN.)
  if (!Object.is(tags.level, seenLevel)) {
    setSeenLevel(tags.level);
    const typed = levelText.trim() === "" ? null : Number(levelText.trim().replace(/,/g, ""));
    if (!Object.is(typed, tags.level)) setLevelText(tags.level?.toString() ?? "");
  }
  const [showDetails, setShowDetails] = useState(
    bulk ? hasDetails({ ...tags, level: null }) : hasDetails(tags),
  );
  const [add, adding] = useMutation(ADD[bulk ? "bulk" : "regular"]);
  const [update, updating] = useMutation(UPDATE[bulk ? "bulk" : "regular"]);
  const busy = adding.loading || updating.loading;
  const failure = adding.error ?? updating.error;

  // The Costume box can switch an entry being edited to another costume of the same Pokémon.
  const pokemonId = picked?.id ?? editing?.pokemon.pokemonId ?? "";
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
    const l = detailsShape.level.safeParse(tags.level);
    const next = {
      pokemon: pokemonId ? undefined : "Pick a Pokémon",
      level: !bulk || l.success ? undefined : l.error.issues[0]?.message,
      quantity: q.success ? undefined : q.error.issues[0]?.message,
      note: n.success ? undefined : n.error.issues[0]?.message,
      details: detailsProblem(bulk ? { ...tags, level: null } : tags) ?? undefined,
    };
    setErrors(next);
    if (next.details) setShowDetails(true);
    if (next.pokemon || next.level || next.details || !q.success || !n.success) return;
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

  function changeLevel(value: string) {
    setLevelText(value);
    const clean = value.trim().replace(/,/g, "");
    const level = clean === "" ? null : Number(clean);
    setSeenLevel(level);
    setTags((t) => {
      const view = { ...t, pokemonId, pokemon: picked };
      const next = { ...t, level };
      // A CP that was worked out from the old level follows the new one (a typed one stays).
      if (t.cp != null && t.cp === workedOutCp(view)) {
        next.cp = workedOutCp({ ...view, level });
      }
      return next;
    });
    setDetailsKey((k) => k + 1);
    if (errors.level) setErrors((e) => ({ ...e, level: undefined }));
  }

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure.message}</Alert>}

      {editing ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">
            Pokémon <span className="text-muted font-normal">({accountName})</span>
          </p>
          <OwnedPokemonLabel
            pokemon={{ ...editing.pokemon, pokemonId, pokemon: picked ?? editing.pokemon.pokemon }}
          />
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
                // Details belong to one Pokémon (its moves, its CP): start them again. The Bulk
                // page's Level up front stays.
                setTags((t) => ({
                  ...setBackground(t, null),
                  ...NO_DETAILS,
                  level: bulk ? t.level : null,
                }));
                setDetailsKey((k) => k + 1);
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
        <FlagToggles pokemon={tags} flags={TRADE_FLAGS} onChange={setTags} picked={picked} />
      </div>

      {pokemonId && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((v) => !v)}
            className="text-blue-text inline-flex items-center gap-1 self-start text-sm font-medium hover:underline"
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
              key={`${pokemonId}:${detailsKey}`}
              pokemon={{ ...tags, pokemonId, pokemon: picked }}
              onChange={(next) => {
                setTags(toInput(next));
                // A costume picked in Details.
                if (next.pokemon && next.pokemon.id !== picked?.id) setPicked(next.pokemon);
              }}
              hideLevel={bulk}
            />
          )}
          {errors.details && <p className="text-danger-text text-xs">{errors.details}</p>}
        </div>
      )}

      <div className={bulk ? "grid grid-cols-2 gap-3" : "grid gap-3 sm:grid-cols-[8rem_1fr]"}>
        {bulk && (
          <TextField
            label="Level"
            inputMode="decimal"
            placeholder="1–51"
            value={levelText}
            onChange={(e) => changeLevel(e.target.value)}
            aria-invalid={!!errors.level}
            help={error(errors.level)}
          />
        )}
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
          className={bulk ? "col-span-2" : undefined}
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
          {noteJoin(match.note, note)}
        </p>
      )}
    </form>
  );
}

/** What happens to the notes when an entry is added to (or combined with) one that has a note. */
function noteJoin(kept: string, added: string) {
  const [a, b] = [kept.trim(), added.trim()];
  if (!a || !b || a === b) return null;
  const cut = `${a}\n${b}`.length > TRADE_NOTE_MAX;
  return cut
    ? ` Your note goes under its note, cut to ${TRADE_NOTE_MAX} characters.`
    : " Your note goes under its note.";
}
