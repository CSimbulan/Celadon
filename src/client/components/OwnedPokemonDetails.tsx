"use client";

// Editing an owned Pokémon's details: level, IVs, CP and moves. With the IVs and base stats,
// level and CP work each other out (src/lib/cp.ts): type either and the other fills in, and a
// red note says when all four don't add up. Moves are picked from the Pokémon's own lists in the
// game data, or typed when the data has none. Background and Costume sit side by side.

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
import { useQuery } from "@apollo/client/react";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { combatPower, isLevel, levelsForCp, type IVs } from "@/lib/cp";
import {
  isSpecialBackground,
  LOCATION_CARDS,
  locationCardLabel,
  locationCardMatches,
} from "@/lib/location-cards";
import { MOVE_TYPES } from "@/lib/move-types";
import { detailsShape, type PokemonDetails } from "@/lib/owned-pokemon";
import { canWearCostume, type PokemonStats } from "@/lib/pokemon";
import { PokemonCostumesQuery } from "../operations";
import type { OwnedPokemonView } from "./OwnedPokemon";
import { moveLabel } from "./OwnedPokemon";
import type { PickedPokemon } from "./PokemonPicker";
import { TypeBadge } from "./PokemonBadges";

type NumberField = "level" | "cp" | "ivAttack" | "ivDefense" | "ivStamina";
type MoveField = "fastMove" | "chargedMove" | "chargedMove2";

const isIv = (v: number | null): v is number =>
  v != null && Number.isInteger(v) && v >= 0 && v <= 15;

/** The base stats and IVs CP needs, or null when the Pokémon's stats or an IV is missing. */
function cpInputs(p: OwnedPokemonView): { stats: PokemonStats; ivs: IVs } | null {
  const poke = p.pokemon;
  if (!poke?.baseAttack || !poke.baseDefense || !poke.baseStamina) return null;
  if (!isIv(p.ivAttack) || !isIv(p.ivDefense) || !isIv(p.ivStamina)) return null;
  return {
    stats: { attack: poke.baseAttack, defense: poke.baseDefense, stamina: poke.baseStamina },
    ivs: { attack: p.ivAttack, defense: p.ivDefense, stamina: p.ivStamina },
  };
}

/** CP from the level, IVs and base stats, or null when any of them is missing or invalid. */
export function workedOutCp(p: OwnedPokemonView): number | null {
  const inputs = cpInputs(p);
  if (!inputs || p.level == null || !isLevel(p.level)) return null;
  return combatPower(inputs.stats, inputs.ivs, p.level);
}

/** The levels (lowest first) that give `p`'s CP with its IVs, or null when that can't be told. */
export function workedOutLevels(p: OwnedPokemonView): number[] | null {
  const inputs = cpInputs(p);
  if (!inputs || p.cp == null || !Number.isInteger(p.cp)) return null;
  return levelsForCp(inputs.stats, inputs.ivs, p.cp);
}

/**
 * When level, CP and IVs are all in but don't fit together, a sentence saying so; else null.
 * Only a warning: saving still works.
 */
export function cpMismatch(p: OwnedPokemonView): string | null {
  const expected = workedOutCp(p);
  if (expected != null && p.cp != null && expected !== p.cp) {
    return `These don't add up: level ${p.level} with these IVs gives CP ${expected}, not ${p.cp}.`;
  }
  const levels = expected == null && p.level == null ? workedOutLevels(p) : null;
  if (levels && levels.length === 0) {
    return `These don't add up: no level gives CP ${p.cp} with these IVs.`;
  }
  return null;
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
    cards: query
      ? group.cards.filter((card) => locationCardMatches(card.name, query))
      : group.cards,
  })).filter((group) => group.cards.length > 0);

  return (
    <Field className="flex min-w-0 flex-1 flex-col gap-1">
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

const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * The Costume field: a search box over the species' costumes from the game data (Pikachu has
 * dozens), with "No costume" (its plain form) first. Picking one switches the Pokémon to that
 * costume form, so its name and picture follow. Shows nothing for a species without costumes, or
 * for another form (an Alolan Raichu can't wear one); the Pokémon search leaves costumes out.
 */
export function CostumePicker({
  pokemon,
  onChange,
  labelClassName = "text-xs font-medium",
}: {
  pokemon: PickedPokemon | null;
  onChange: (pokemon: PickedPokemon) => void;
  labelClassName?: string;
}) {
  const [query, setQuery] = useState("");
  const wearable = !!pokemon && canWearCostume(pokemon);
  const { data } = useQuery(PokemonCostumesQuery, {
    variables: { species: pokemon?.species ?? "" },
    skip: !wearable,
  });
  const choices = data?.pokemonCostumes ?? [];
  if (!pokemon || !wearable || !choices.some((c) => c.id === pokemon.id)) return null;

  const [plain, ...costumes] = choices;
  const shown = query ? costumes.filter((c) => fold(c.form ?? "").includes(fold(query))) : costumes;

  return (
    <Field className="flex min-w-0 flex-1 flex-col gap-1">
      <Label className={labelClassName}>Costume</Label>
      <Combobox
        value={pokemon.id}
        onChange={(id: string | null) => {
          const next = choices.find((c) => c.id === (id ?? plain!.id));
          if (next && next.id !== pokemon.id) onChange(next);
          setQuery("");
        }}
        onClose={() => setQuery("")}
        immediate
      >
        <div className="relative">
          <ComboboxInput
            displayValue={(id: string) => choices.find((c) => c.id === id && c.costume)?.form ?? ""}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="No costume"
            autoComplete="off"
            className={`${INPUT} pr-9`}
          />
          {pokemon.costume ? (
            <button
              type="button"
              aria-label="Clear Costume"
              onClick={() => onChange(plain!)}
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
          className="border-border bg-field z-50 mt-1 max-h-72 w-(--input-width) min-w-56 overflow-y-auto rounded-xl border p-1 text-sm shadow-lg outline-none empty:invisible"
        >
          {!query && (
            <ComboboxOption
              value={plain!.id}
              className="data-focus:bg-highlight text-muted cursor-pointer rounded-md px-2 py-1.5"
            >
              No costume
            </ComboboxOption>
          )}
          {shown.map((c) => (
            <ComboboxOption
              key={c.id}
              value={c.id}
              className="data-focus:bg-highlight data-selected:font-semibold cursor-pointer rounded-md px-2 py-1.5"
            >
              {c.form}
            </ComboboxOption>
          ))}
          {query && shown.length === 0 && (
            <p className="text-muted px-2 py-1.5">No costumes match.</p>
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
        className={`${INPUT} hover:border-muted flex items-center justify-between gap-2 text-left`}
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

/**
 * The details of one Pokémon, edited in place. Changes go to `onChange` as they're typed.
 * `hideLevel` leaves the Level box out, for a form that has its own (the Outbox's Bulk page): a
 * CP typed here still works out the level. Remount it (a new key) when that level changes.
 */
export function OwnedPokemonDetails({
  pokemon,
  onChange,
  hideLevel = false,
}: {
  pokemon: OwnedPokemonView;
  onChange: (next: OwnedPokemonView) => void;
  hideLevel?: boolean;
}) {
  const id = useId();
  // What's typed, so "40." or "" can sit in a box while the number is being written.
  // A CP that wasn't saved but can be worked out is filled in from the start (and saved with the
  // rest), as if the level had just been typed.
  const [startCp] = useState(() => (pokemon.cp == null ? workedOutCp(pokemon) : null));
  const [text, setText] = useState<Record<NumberField, string>>(() => ({
    level: pokemon.level?.toString() ?? "",
    cp: (pokemon.cp ?? startCp)?.toString() ?? "",
    ivAttack: pokemon.ivAttack?.toString() ?? "",
    ivDefense: pokemon.ivDefense?.toString() ?? "",
    ivStamina: pokemon.ivStamina?.toString() ?? "",
  }));
  // Which of level and CP the editor filled in itself (rather than you typing it).
  // A saved level and CP that agree count as worked out, so changing either updates the other;
  // ones that disagree count as typed, and the red note shows until one is fixed.
  const [filled, setFilled] = useState(() => {
    const agree = pokemon.cp != null && pokemon.cp === workedOutCp(pokemon);
    return { level: agree, cp: agree || startCp != null };
  });
  useEffect(() => {
    if (startCp != null) onChange({ ...pokemon, cp: startCp });
    // Once, when the editor opens: later changes go through setNumber.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const mismatch = cpMismatch(pokemon);
  const otherLevels = pokemon.level != null ? (workedOutLevels(pokemon) ?? []) : [];

  /**
   * Level and CP fill each other in, with the IVs and base stats: typing a level works out the CP,
   * typing a CP works out the (lowest) level that gives it. Changing an IV works out the CP from
   * the level, or the level from the CP when there's no level yet.
   */
  function setNumber(field: NumberField, value: string) {
    setText((t) => ({ ...t, [field]: value }));
    const clean = value.trim().replace(/,/g, "");
    let next = { ...pokemon, [field]: clean === "" ? null : Number(clean) };
    if (field === "level") setFilled((f) => ({ ...f, level: false }));
    if (field === "cp") setFilled((f) => ({ ...f, cp: false }));
    // Puts a worked-out number in `target`, or clears one that was only ever worked out (from a
    // half-typed number, say) when it can't be worked out any more. A number you typed is never
    // replaced: when it disagrees, the red note says so.
    const fill = (target: "level" | "cp", worked: number | null | undefined) => {
      if (next[target] != null && !filled[target]) return;
      if (worked == null) {
        if (!filled[target]) return;
        next = { ...next, [target]: null };
        setText((t) => ({ ...t, [target]: "" }));
        setFilled((f) => ({ ...f, [target]: false }));
        return;
      }
      next = { ...next, [target]: worked };
      setText((t) => ({ ...t, [target]: String(worked) }));
      setFilled((f) => ({ ...f, [target]: true }));
    };
    const fromLevel = () => fill("cp", workedOutCp(next));
    const fromCp = () => fill("level", workedOutLevels(next)?.[0]);
    // An IV changed: work the CP out from the level when it can, else the level from the CP.
    const cpFree = next.cp == null || filled.cp;
    if (field === "level") fromLevel();
    else if (field === "cp") fromCp();
    else if (next.level != null && cpFree) fromLevel();
    else fromCp();
    onChange(next);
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
      <div
        className={`grid gap-2 ${hideLevel ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3 sm:grid-cols-5"}`}
      >
        {!hideLevel && numberBox("level", "Level", { placeholder: "1–51" })}
        {numberBox("ivAttack", "Attack IV", { placeholder: "0–15" })}
        {numberBox("ivDefense", "Defense IV", { placeholder: "0–15" })}
        {numberBox("ivStamina", "HP IV", { placeholder: "0–15" })}
        {numberBox("cp", "CP", {
          placeholder: "CP",
          title: "Type the level or the CP: with the IVs, the other is worked out",
        })}
      </div>
      {mismatch ? (
        <p className="text-danger-text text-xs font-medium" role="status">
          {mismatch}
        </p>
      ) : (
        otherLevels.length > 1 && (
          <p className="text-muted text-xs" role="status">
            This CP also fits level {otherLevels.filter((l) => l !== pokemon.level).join(", ")}.
          </p>
        )
      )}
      <div className="grid gap-2 sm:grid-cols-3">
        {moveBox("fastMove", "Fast Move")}
        {moveBox("chargedMove", "Charged Move")}
        {moveBox("chargedMove2", "Second Charged Move")}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-2">
        <BackgroundPicker
          value={pokemon.locationCard}
          onChange={(card) =>
            onChange({
              ...pokemon,
              locationCard: card,
              // Picking a background also marks it with the Background tag (the Outbox's).
              background: card ? true : pokemon.background,
            })
          }
        />
        <CostumePicker
          pokemon={pokemon.pokemon}
          onChange={(costume) => onChange({ ...pokemon, pokemonId: costume.id, pokemon: costume })}
        />
      </div>
    </div>
  );
}
