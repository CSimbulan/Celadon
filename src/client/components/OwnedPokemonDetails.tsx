"use client";

// Editing an owned Pokémon's details: level, IVs, CP and moves. CP is worked out from the level,
// IVs and base stats when all are known (src/lib/cp.ts); otherwise it can be typed. Moves are
// picked from the Pokémon's own lists in the game data, or typed when the data has none.

import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Field,
  Label,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/react";
import { ChevronDown, X } from "lucide-react";
import { useId, useState } from "react";
import { combatPower, isLevel } from "@/lib/cp";
import { isSpecialBackground, LOCATION_CARDS, locationCardLabel } from "@/lib/location-cards";
import { MOVE_TYPES } from "@/lib/move-types";
import { detailsShape, type PokemonDetails } from "@/lib/owned-pokemon";
import type { OwnedPokemonView } from "./OwnedPokemon";
import { moveLabel } from "./OwnedPokemon";
import { TypeBadge } from "./PokemonBadges";

type NumberField = "level" | "cp" | "ivAttack" | "ivDefense" | "ivStamina";
type MoveField = "fastMove" | "chargedMove" | "chargedMove2";

const isIv = (v: number | null): v is number =>
  v != null && Number.isInteger(v) && v >= 0 && v <= 15;

/** CP from the level, IVs and base stats, or null when any of them is missing or invalid. */
export function workedOutCp(p: OwnedPokemonView): number | null {
  const poke = p.pokemon;
  if (!poke?.baseAttack || !poke.baseDefense || !poke.baseStamina) return null;
  if (p.level == null || !isLevel(p.level)) return null;
  if (!isIv(p.ivAttack) || !isIv(p.ivDefense) || !isIv(p.ivStamina)) return null;
  return combatPower(
    { attack: poke.baseAttack, defense: poke.baseDefense, stamina: poke.baseStamina },
    { attack: p.ivAttack, defense: p.ivDefense, stamina: p.ivStamina },
    p.level,
  );
}

/** With CP filled in from the other numbers when it can be worked out. */
export function withWorkedOutCp<T extends OwnedPokemonView>(p: T): T {
  const cp = workedOutCp(p);
  return cp == null ? p : { ...p, cp };
}

/** The first problem with `p`'s details, as "Level: …", or null. */
export function detailsProblem(p: PokemonDetails): string | null {
  const labels: Record<keyof PokemonDetails, string> = {
    level: "Level",
    cp: "CP",
    ivAttack: "Attack IV",
    ivDefense: "Defense IV",
    ivStamina: "HP IV",
    fastMove: "Fast move",
    chargedMove: "Charged move",
    chargedMove2: "Second charged move",
    locationCard: "Background",
  };
  for (const [field, rule] of Object.entries(detailsShape)) {
    const result = rule.safeParse(p[field as keyof PokemonDetails]);
    if (!result.success)
      return `${labels[field as keyof PokemonDetails]}: ${result.error.issues[0]?.message}`;
  }
  return null;
}

const INPUT =
  "border-border bg-field w-full rounded-lg border px-2.5 py-2 text-base outline-none " +
  "focus:border-brand-text focus:ring-brand/30 focus:ring-2 disabled:opacity-70 sm:text-sm";

/** Every background, by name, in two groups: location cards, then special backgrounds. */
const BACKGROUND_GROUPS = [
  { label: "Location Cards", special: false },
  { label: "Special Backgrounds", special: true },
].map(({ label, special }) => ({
  label,
  cards: LOCATION_CARDS.filter((name) => isSpecialBackground(name) === special)
    .map((name) => ({ name, label: locationCardLabel(name) }))
    .sort((a, b) => a.label.localeCompare(b.label)),
}));

/** Whether every word typed appears in `label` ("gofest 2024" finds "GO Fest 2024 Madrid"). */
const matches = (label: string, query: string) => {
  const haystack = label.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
};

/**
 * The Background field: a search box over every background, grouped like BACKGROUND_GROUPS, with
 * "No background" first. Typing filters by name; the ✕ (or picking "No background") clears it.
 */
function BackgroundPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (card: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const groups = BACKGROUND_GROUPS.map((group) => ({
    ...group,
    cards: query ? group.cards.filter((card) => matches(card.label, query)) : group.cards,
  })).filter((group) => group.cards.length > 0);

  return (
    <Field className="flex flex-col gap-1">
      <Label className="text-xs font-medium">Background</Label>
      <Combobox
        value={value}
        onChange={(card: string | null) => {
          onChange(card);
          setQuery("");
        }}
        onClose={() => setQuery("")}
        immediate
      >
        <div className="relative">
          <ComboboxInput
            displayValue={(card: string | null) => (card ? locationCardLabel(card) : "")}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="No background"
            autoComplete="off"
            className={`${INPUT} pr-9`}
          />
          {value ? (
            <button
              type="button"
              aria-label="Clear Background"
              onClick={() => onChange(null)}
              className="text-muted hover:text-foreground absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded"
            >
              <X size={14} aria-hidden />
            </button>
          ) : (
            <ChevronDown
              size={16}
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 opacity-70"
            />
          )}
        </div>
        <ComboboxOptions
          anchor="bottom start"
          className="border-border bg-field z-50 mt-1 max-h-72 w-(--input-width) min-w-64 overflow-y-auto rounded-xl border p-1 text-sm shadow-lg outline-none empty:invisible"
        >
          {!query && (
            <ComboboxOption
              value={null}
              className="data-focus:bg-highlight text-muted cursor-pointer rounded-md px-2 py-1.5"
            >
              No background
            </ComboboxOption>
          )}
          {groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label}>
              <p
                aria-hidden
                className="text-muted px-2 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase"
              >
                {group.label}
              </p>
              {group.cards.map((card) => (
                <ComboboxOption
                  key={card.name}
                  value={card.name}
                  className="data-focus:bg-highlight data-selected:font-semibold cursor-pointer rounded-md px-2 py-1.5"
                >
                  {card.label}
                </ComboboxOption>
              ))}
            </div>
          ))}
          {query && groups.length === 0 && (
            <p className="text-muted px-2 py-1.5">No backgrounds match.</p>
          )}
        </ComboboxOptions>
      </Combobox>
    </Field>
  );
}

/** A move with its type icon (none for a typed-in move, whose type isn't known). */
function MoveName({ id, label }: { id: string; label: string }) {
  const type = MOVE_TYPES[id];
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {type && <TypeBadge type={type} size={16} />}
      <span className="truncate">{label}</span>
    </span>
  );
}

/**
 * A move dropdown: like a <select>, but each move shows its type icon (a native list can't hold
 * pictures). The list is white, like the text boxes. `id` goes on the button, so the field's
 * <label htmlFor> names it.
 */
function MoveSelect({
  id,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  value: string;
  options: { id: string; label: string }[];
  disabled: boolean;
  onChange: (move: string) => void;
}) {
  const current = options.find((o) => o.id === value);
  return (
    <Listbox value={value} onChange={onChange} disabled={disabled}>
      <ListboxButton
        id={id}
        className={`${INPUT} flex items-center justify-between gap-2 text-left`}
      >
        {current ? <MoveName {...current} /> : <span className="text-muted">None</span>}
        <ChevronDown size={16} aria-hidden className="shrink-0 opacity-70" />
      </ListboxButton>
      <ListboxOptions
        anchor="bottom start"
        className="border-border bg-field z-50 mt-1 max-h-64 w-(--button-width) min-w-48 overflow-y-auto rounded-xl border p-1 text-sm shadow-lg outline-none"
      >
        {[{ id: "", label: "None" }, ...options].map((o) => (
          <ListboxOption
            key={o.id || "none"}
            value={o.id}
            className="data-focus:bg-highlight data-selected:font-semibold flex cursor-pointer rounded-md px-2 py-1.5"
          >
            {o.id ? <MoveName {...o} /> : <span className="text-muted">None</span>}
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
}

/** The details of one Pokémon, edited in place. Changes go to `onChange` as they're typed. */
export function OwnedPokemonDetails({
  pokemon,
  onChange,
}: {
  pokemon: OwnedPokemonView;
  onChange: (next: OwnedPokemonView) => void;
}) {
  const id = useId();
  // What's typed, so "40." or "" can sit in a box while the number is being written.
  const [text, setText] = useState<Record<NumberField, string>>(() => ({
    level: pokemon.level?.toString() ?? "",
    cp: pokemon.cp?.toString() ?? "",
    ivAttack: pokemon.ivAttack?.toString() ?? "",
    ivDefense: pokemon.ivDefense?.toString() ?? "",
    ivStamina: pokemon.ivStamina?.toString() ?? "",
  }));
  const cp = workedOutCp(pokemon);

  function setNumber(field: NumberField, value: string) {
    setText((t) => ({ ...t, [field]: value }));
    const clean = value.trim().replace(/,/g, "");
    let next = { ...pokemon, [field]: clean === "" ? null : Number(clean) };
    if (field !== "cp" && workedOutCp(next) == null && workedOutCp(pokemon) != null) {
      // It can't be worked out any more: don't keep the old worked-out CP.
      next = { ...next, cp: null };
      setText((t) => ({ ...t, cp: "" }));
    }
    onChange(withWorkedOutCp(next));
  }

  function setMove(field: MoveField, value: string) {
    const next = { ...pokemon, [field]: value || null };
    // No second charged move without a first.
    if (field === "chargedMove" && !value) next.chargedMove2 = null;
    onChange(next);
  }

  const error = (field: NumberField) => {
    const result = detailsShape[field].safeParse(pokemon[field]);
    return result.success ? null : (result.error.issues[0]?.message ?? "Not valid");
  };

  const numberBox = (field: NumberField, label: string, extra: object = {}) => {
    const problem = error(field);
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-${field}`} className="text-xs font-medium">
          {label}
        </label>
        <input
          id={`${id}-${field}`}
          inputMode="decimal"
          value={text[field]}
          onChange={(e) => setNumber(field, e.target.value)}
          aria-invalid={!!problem}
          aria-describedby={problem ? `${id}-${field}-error` : undefined}
          className={INPUT}
          {...extra}
        />
        {problem && (
          <p id={`${id}-${field}-error`} className="text-danger-text text-xs">
            {problem}
          </p>
        )}
      </div>
    );
  };

  const moves = {
    fastMove: pokemon.pokemon?.fastMoves ?? [],
    chargedMove: pokemon.pokemon?.chargedMoves ?? [],
    chargedMove2: pokemon.pokemon?.chargedMoves ?? [],
  };

  const moveBox = (field: MoveField, label: string) => {
    const list = moves[field];
    const value = pokemon[field] ?? "";
    const disabled = field === "chargedMove2" && !pokemon.chargedMove;
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-${field}`} className="text-xs font-medium">
          {label}
        </label>
        {list.length > 0 ? (
          <MoveSelect
            id={`${id}-${field}`}
            value={value}
            disabled={disabled}
            onChange={(move) => setMove(field, move)}
            options={[
              ...list
                .filter((m) => field !== "chargedMove2" || m.moveId !== pokemon.chargedMove)
                .map((m) => ({ id: m.moveId, label: m.name + (m.elite ? " (Elite)" : "") })),
              // A move the list no longer has (or one typed earlier) stays choosable.
              ...(value && !list.some((m) => m.moveId === value)
                ? [{ id: value, label: moveLabel(value) }]
                : []),
            ]}
          />
        ) : (
          <input
            id={`${id}-${field}`}
            value={value}
            disabled={disabled}
            maxLength={40}
            placeholder="Move name"
            onChange={(e) => setMove(field, e.target.value)}
            className={INPUT}
          />
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {numberBox("level", "Level", { placeholder: "1–51" })}
        {numberBox("ivAttack", "Attack IV", { placeholder: "0–15" })}
        {numberBox("ivDefense", "Defense IV", { placeholder: "0–15" })}
        {numberBox("ivStamina", "HP IV", { placeholder: "0–15" })}
        {cp != null ? (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-cp-worked`} className="text-xs font-medium">
              CP
            </label>
            <input
              id={`${id}-cp-worked`}
              value={cp.toLocaleString("en")}
              readOnly
              title="Worked out from the level, IVs and base stats"
              className={`${INPUT} font-semibold`}
            />
          </div>
        ) : (
          numberBox("cp", "CP", { placeholder: "CP" })
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {moveBox("fastMove", "Fast Move")}
        {moveBox("chargedMove", "Charged Move")}
        {moveBox("chargedMove2", "Second Charged Move")}
      </div>
      <BackgroundPicker
        value={pokemon.locationCard}
        onChange={(card) =>
          onChange({
            ...pokemon,
            locationCard: card,
            // Picking a background also marks it with the Background tag (Trade Fodder's).
            background: card ? true : pokemon.background,
          })
        }
      />
    </div>
  );
}
