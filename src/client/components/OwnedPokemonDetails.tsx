"use client";

// Editing an owned Pokémon's details: level, IVs, CP and moves. CP is worked out from the level,
// IVs and base stats when all are known (src/lib/cp.ts); otherwise it can be typed. Moves are
// picked from the Pokémon's own lists in the game data, or typed when the data has none.

import { useId, useState } from "react";
import { combatPower, isLevel } from "@/lib/cp";
import { detailsShape, type PokemonDetails } from "@/lib/owned-pokemon";
import type { OwnedPokemonView } from "./OwnedPokemon";
import { moveLabel } from "./OwnedPokemon";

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
          <select
            id={`${id}-${field}`}
            value={value}
            disabled={disabled}
            onChange={(e) => setMove(field, e.target.value)}
            className={INPUT}
          >
            <option value="">None</option>
            {list
              .filter((m) => field !== "chargedMove2" || m.moveId !== pokemon.chargedMove)
              .map((m) => (
                <option key={m.moveId} value={m.moveId}>
                  {m.name}
                  {m.elite ? " (Elite)" : ""}
                </option>
              ))}
            {/* A move the list no longer has (or one typed earlier) stays choosable. */}
            {value && !list.some((m) => m.moveId === value) && (
              <option value={value}>{moveLabel(value)}</option>
            )}
          </select>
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
              className={`${INPUT} bg-transparent font-semibold`}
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
    </div>
  );
}
