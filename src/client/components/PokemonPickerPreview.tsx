"use client";

import { useState } from "react";
import { POKEMON_TYPES, TYPE_INFO, type PokemonType } from "@/lib/pokemon-types";
import { PokemonPicker, type PickedPokemon } from "./PokemonPicker";

/** The development-only /dev/pokemon page: the picker, a type filter and what was picked. */
export function PokemonPickerPreview({ source }: { source: string }) {
  const [picked, setPicked] = useState<PickedPokemon | null>(null);
  const [type, setType] = useState<PokemonType | "">("");
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pokémon Picker</h1>
        <p className="text-muted mt-1 text-sm">
          Development only. Pokémon data comes from {source}.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="type-filter" className="text-sm font-medium">
          Type Filter
        </label>
        <select
          id="type-filter"
          value={type}
          onChange={(e) => setType(e.target.value as PokemonType | "")}
          className="border-border bg-surface rounded-lg border px-3 py-2.5 text-base sm:text-sm"
        >
          <option value="">Any type</option>
          {POKEMON_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_INFO[t].label}
            </option>
          ))}
        </select>
      </div>
      <PokemonPicker label="Pokémon" value={picked} onChange={setPicked} type={type || undefined} />
      <pre
        aria-label="Picked Pokémon"
        className="border-border bg-surface overflow-x-auto rounded-lg border p-3 text-xs"
      >
        {picked ? JSON.stringify(picked, null, 2) : "Nothing picked yet."}
      </pre>
    </div>
  );
}
