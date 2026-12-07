// Where Celadon's Pokémon list comes from, and how it's kept.
//
// pokemon-go-api (POKEMON_API_URL, needs POKEMON_API_KEY) sleeps on Render's free plan and can
// take a minute to wake, and its full list is about 5 MB. So it's fetched at most once a day:
//   1. in memory on this server instance (an hour);
//   2. in MongoDB (PokemonCache, a day), shared by every instance (Vercel runs many);
//   3. from the API, saving the result to 1 and 2.
// If the API can't be reached, an older saved copy is used rather than failing. Without an API
// key outside production, a small built-in sample list is used instead (development, tests, CI).
// Framework-free, like the rest of src/server.

import type { PokemonEntry } from "../../lib/pokemon";
import { connectDb } from "../db/connect";
import { PokemonCacheModel } from "../db/models";
import { parsePokemonList } from "./parse";
import { SAMPLE_POKEMON } from "./sample";

export const MEMORY_TTL_MS = 60 * 60 * 1000;
export const SAVED_TTL_MS = 24 * 60 * 60 * 1000;
/** Long enough for Render's free plan to wake up. */
const FETCH_TIMEOUT_MS = 120_000;
const DEFAULT_API_URL = "https://pokemon-go-api.onrender.com";

/** The Pokémon list can't be loaded at all (no saved copy and the API is unreachable). */
export class PokemonDataUnavailable extends Error {}

type Memory = { entries: PokemonEntry[]; loadedAt: number } | null;
const state = ((
  globalThis as { __celadonPokemon?: { memory: Memory; pending: Promise<PokemonEntry[]> | null } }
).__celadonPokemon ??= { memory: null, pending: null });

/** Forget the in-memory copy (tests). */
export function resetPokemonMemory() {
  state.memory = null;
  state.pending = null;
}

async function fetchFromApi(): Promise<PokemonEntry[]> {
  const base = (process.env.POKEMON_API_URL?.trim() || DEFAULT_API_URL).replace(/\/$/, "");
  const res = await fetch(`${base}/pokemon?full=true`, {
    headers: { "X-API-Key": process.env.POKEMON_API_KEY!, accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`pokemon-go-api answered ${res.status}`);
  const entries = parsePokemonList(await res.json());
  if (entries.length === 0) throw new Error("pokemon-go-api returned no Pokémon");
  return entries;
}

/**
 * The saved list's id. Bump it when PokemonEntry gains fields or parsing changes, so copies saved
 * before aren't used: v2 added base stats and moves, v3 form-change moves (Behemoth Blade…), v5 moves listed by number (Plasma Fists…) and Secret Sword, v6 non-TM moves (Dragon Ascent), v7 Roar of Time and Spacial Rend, v8 Kowtow Cleave, v9 Darkrai's Foul Play.
 */
export const CACHE_ID = "index-v9";

async function load(): Promise<PokemonEntry[]> {
  if (!process.env.POKEMON_API_KEY?.trim()) {
    if (process.env.NODE_ENV === "production") {
      throw new PokemonDataUnavailable("POKEMON_API_KEY isn't set");
    }
    return SAMPLE_POKEMON;
  }
  await connectDb();
  const saved = await PokemonCacheModel.findById(CACHE_ID).lean();
  if (saved && Date.now() - saved.fetchedAt.getTime() < SAVED_TTL_MS) return saved.entries;
  try {
    const entries = await fetchFromApi();
    await PokemonCacheModel.updateOne(
      { _id: CACHE_ID },
      { $set: { entries, fetchedAt: new Date() } },
      { upsert: true },
    );
    return entries;
  } catch (err) {
    console.error("[pokemon] Couldn't refresh the Pokémon list:", err);
    if (saved) return saved.entries;
    throw new PokemonDataUnavailable("pokemon-go-api couldn't be reached");
  }
}

/** Every Pokémon and form Celadon knows about. */
export async function pokemonIndex(): Promise<PokemonEntry[]> {
  if (state.memory && Date.now() - state.memory.loadedAt < MEMORY_TTL_MS) {
    return state.memory.entries;
  }
  // One load at a time: many searches arriving while the API wakes up share the same fetch.
  state.pending ??= load()
    .then((entries) => {
      state.memory = { entries, loadedAt: Date.now() };
      return entries;
    })
    .finally(() => {
      state.pending = null;
    });
  return state.pending;
}
