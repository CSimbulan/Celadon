// Where Celadon's Pokémon list comes from, and how it's kept.
//
// pokemon-go-api (POKEMON_API_URL, needs POKEMON_API_KEY) sleeps on Render's free plan and can
// take a minute to wake, and its full list is about 5 MB. So it's fetched at most once a day:
//   1. in memory on this server instance (an hour);
//   2. in MongoDB (PokemonCache, a day), shared by every instance (Vercel runs many);
//   3. from the API, saving the result to 1 and 2.
// A saved copy older than a day is still used straight away, and refreshed after the response
// (`runLater`, Next's `after()` in the GraphQL route), so nobody waits for the API to wake up.
// Only with nothing saved at all does a request wait for the API. If the API can't be reached,
// the older saved copy keeps being used rather than failing. Without an API
// key outside production, a small built-in sample list is used instead (development, tests, CI).
// Framework-free, like the rest of src/server.

import type { PokemonEntry } from "../../lib/pokemon";
import { connectDb } from "../db/connect";
import { PokemonCacheModel } from "../db/models";
import { parsePokemonList } from "./parse";
import { withPictures } from "./pictures";
import { SAMPLE_POKEMON } from "./sample";

export const MEMORY_TTL_MS = 60 * 60 * 1000;
export const SAVED_TTL_MS = 24 * 60 * 60 * 1000;
/** Long enough for Render's free plan to wake up. */
const FETCH_TIMEOUT_MS = 120_000;
const DEFAULT_API_URL = "https://pokemon-go-api.onrender.com";

/** The Pokémon list can't be loaded at all (no saved copy and the API is unreachable). */
export class PokemonDataUnavailable extends Error {}

/**
 * Runs a task after the response has been sent, keeping the server alive until it finishes
 * (Next's `after()`). The default just starts it, which is enough on a long-running server.
 */
export type RunLater = (task: () => Promise<void>) => void;
const startNow: RunLater = (task) => void task();

type Memory = { entries: PokemonEntry[]; loadedAt: number } | null;
type State = {
  memory: Memory;
  pending: Promise<PokemonEntry[]> | null;
  /** Whether this instance is already refreshing an old saved copy in the background. */
  refreshing: boolean;
};
const state = ((globalThis as { __celadonPokemon?: State }).__celadonPokemon ??= {
  memory: null,
  pending: null,
  refreshing: false,
});

/** Forget the in-memory copy (tests). */
export function resetPokemonMemory() {
  state.memory = null;
  state.pending = null;
  state.refreshing = false;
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
 * before aren't used: v2 added base stats and moves, v3 form-change moves (Behemoth Blade…), v5 moves listed by number (Plasma Fists…) and Secret Sword, v6 non-TM moves (Dragon Ascent), v7 Roar of Time and Spacial Rend, v8 Kowtow Cleave, v9 Darkrai's Foul Play, v10 formOnly, v11 event-year costumes and unlisted "S" forms.
 */
export const CACHE_ID = "index-v11";

/**
 * The list as it's served: pictures checked against the uploaded ones, and older costumes added
 * (src/server/pokemon/pictures.ts). Saved copies keep the game data's own, so a new list of
 * uploaded pictures (a deploy) takes effect without fetching again.
 */
const served = new WeakMap<readonly PokemonEntry[], PokemonEntry[]>();
function serve(entries: readonly PokemonEntry[]): PokemonEntry[] {
  let list = served.get(entries);
  if (!list) {
    list = withPictures(entries);
    served.set(entries, list);
  }
  return list;
}

/** Fetches a fresh list from the API and saves it (MongoDB and this instance's memory). */
async function refresh(): Promise<PokemonEntry[]> {
  const fetched = await fetchFromApi();
  await PokemonCacheModel.updateOne(
    { _id: CACHE_ID },
    { $set: { entries: fetched, fetchedAt: new Date() } },
    { upsert: true },
  );
  const entries = serve(fetched);
  state.memory = { entries, loadedAt: Date.now() };
  return entries;
}

/** Refreshes an old saved copy without making anyone wait (once at a time per instance). */
function refreshLater(runLater: RunLater) {
  if (state.refreshing) return;
  state.refreshing = true;
  runLater(async () => {
    try {
      await refresh();
    } catch (err) {
      console.error("[pokemon] Couldn't refresh the Pokémon list:", err);
    } finally {
      state.refreshing = false;
    }
  });
}

async function load(runLater: RunLater): Promise<PokemonEntry[]> {
  if (!process.env.POKEMON_API_KEY?.trim()) {
    if (process.env.NODE_ENV === "production") {
      throw new PokemonDataUnavailable("POKEMON_API_KEY isn't set");
    }
    return serve(SAMPLE_POKEMON);
  }
  await connectDb();
  const saved = await PokemonCacheModel.findById(CACHE_ID).lean();
  if (saved) {
    if (Date.now() - saved.fetchedAt.getTime() >= SAVED_TTL_MS) refreshLater(runLater);
    return serve(saved.entries);
  }
  try {
    return await refresh();
  } catch (err) {
    console.error("[pokemon] Couldn't load the Pokémon list:", err);
    throw new PokemonDataUnavailable("pokemon-go-api couldn't be reached");
  }
}

/**
 * Every Pokémon and form Celadon knows about. `runLater` runs the refresh of an old saved copy
 * after the response (see RunLater).
 */
export async function pokemonIndex(runLater: RunLater = startNow): Promise<PokemonEntry[]> {
  if (state.memory && Date.now() - state.memory.loadedAt < MEMORY_TTL_MS) {
    return state.memory.entries;
  }
  // One load at a time: many requests arriving together share the same database read.
  state.pending ??= load(runLater)
    .then((entries) => {
      // A background refresh that already finished has put a newer list in memory.
      if (!state.memory || Date.now() - state.memory.loadedAt >= MEMORY_TTL_MS) {
        state.memory = { entries, loadedAt: Date.now() };
      }
      return state.memory.entries;
    })
    .finally(() => {
      state.pending = null;
    });
  return state.pending;
}
