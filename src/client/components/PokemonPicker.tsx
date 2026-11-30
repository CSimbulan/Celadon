"use client";

import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Label,
  Field,
} from "@headlessui/react";
import { useQuery } from "@apollo/client/react";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { PokemonFieldsFragment } from "@/gql/graphql";
import { displayName } from "@/lib/pokemon";
import type { PokemonType } from "@/lib/pokemon-types";
import { PokemonSearchQuery } from "../operations";
import { PokemonAvatar, PokemonTags, TypeBadge } from "./PokemonBadges";

export type PickedPokemon = PokemonFieldsFragment;

/** After this long without an answer, say the Pokémon service may be waking up. */
const SLOW_MS = 3000;

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/**
 * Search for a Pokémon by name, form or dex number and pick one. `type` limits the results to
 * one type (a battle party for Fire only offers Fire Pokémon).
 */
export function PokemonPicker({
  label,
  value,
  onChange,
  type,
  placeholder = "Search by name or dex number",
  autoFocus,
}: {
  label: string;
  value: PickedPokemon | null;
  onChange: (pokemon: PickedPokemon | null) => void;
  type?: PokemonType;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 200);
  const searching = search.length > 0 || !!type;
  const { data, loading, error } = useQuery(PokemonSearchQuery, {
    variables: { query: search, type, limit: 20 },
    skip: !searching,
  });
  const results = data?.pokemonSearch ?? [];

  // The first search after a quiet spell can wait for Render to wake the API.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [loading]);

  const status = error
    ? error.message
    : loading
      ? slow
        ? "Waking up the Pokémon service. This can take up to a minute."
        : "Searching…"
      : searching && results.length === 0 && search === query.trim()
        ? "No Pokémon match."
        : null;

  return (
    <Field className="flex flex-col gap-1">
      <Label className="text-sm font-medium">{label}</Label>
      <Combobox
        value={value}
        onChange={(picked) => {
          onChange(picked);
          setQuery("");
        }}
        by="id"
        immediate
      >
        <div className="relative">
          <Search
            size={16}
            aria-hidden
            className="text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          />
          <ComboboxInput
            autoFocus={autoFocus}
            displayValue={(p: PickedPokemon | null) => (p ? displayName(p) : "")}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            className="border-border bg-surface focus:border-brand focus:ring-brand/30 w-full rounded-lg border py-2.5 pr-9 pl-9 text-base outline-none focus:ring-2 sm:text-sm"
          />
          {value && (
            <button
              type="button"
              aria-label="Clear"
              onClick={() => onChange(null)}
              className="text-muted hover:text-foreground absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded"
            >
              <X size={14} aria-hidden />
            </button>
          )}
        </div>
        {/* In the page flow, not floating: a floating list had no room on short screens and
            inside dialogs. */}
        <ComboboxOptions className="border-border bg-surface mt-1 max-h-72 overflow-y-auto rounded-xl border p-1 shadow-sm empty:hidden">
          {results.map((pokemon) => (
            <ComboboxOption
              key={pokemon.id}
              value={pokemon}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 data-focus:bg-black/5 dark:data-focus:bg-white/10"
            >
              <PokemonAvatar pokemon={pokemon} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{displayName(pokemon)}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1">
                  {pokemon.types.map((t) => (
                    <TypeBadge key={t} type={t} />
                  ))}
                  <PokemonTags pokemon={pokemon} />
                </p>
              </div>
            </ComboboxOption>
          ))}
        </ComboboxOptions>
      </Combobox>
      {status && (
        <p
          role="status"
          className={`text-xs ${error ? "text-red-700 dark:text-red-300" : "text-muted"}`}
        >
          {status}
        </p>
      )}
    </Field>
  );
}
