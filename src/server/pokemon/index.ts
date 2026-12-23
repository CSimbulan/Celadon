// Where Celadon's Pokémon list comes from, and how it's kept.
//
// pokemon-go-api (POKEMON_API_URL, needs POKEMON_API_KEY) sleeps on Render's free plan and can
// take a minute to wake, and its full list is about 6 MB. So no request ever waits for it. The
// list comes from the first of these that has it:
//   1. memory on this server instance;
//   2. MongoDB (PokemonCache), the newest the API has sent, shared by every instance (Vercel runs
//      many). When it's the same list as the snapshot (`hash`), only its version is read;
//   3. the snapshot every deployment carries (snapshot.json), for when nothing is saved: a new
//      database, or a CACHE_ID bump.
// Once the saved copy is an hour old, or when there's none, the API is asked for a newer one after
// the response (`runLater`, Next's `after()` in the GraphQL route). It's asked with the version we
// have (`etag`), so when nothing changed it answers just that. If it can't be reached, the copy we
// have keeps being used. Without an API key outside production, a small built-in sample list is
// used instead (development, tests, CI).
// Framework-free, like the rest of src/server.

import { createHash } from "node:crypto";
import type { PokemonEntry } from "../../lib/pokemon";
import { connectDb } from "../db/connect";
import { PokemonCacheModel } from "../db/models";
import { fetchIfChanged, hasApiKey } from "./api";
import { parsePokemonList } from "./parse";
import { withPictures } from "./pictures";
import { SAMPLE_POKEMON } from "./sample";

export const MEMORY_TTL_MS = 60 * 60 * 1000;
/** How long an instance keeps a copy that's being refreshed before looking for a newer one. */
export const OLD_MEMORY_MS = 10 * 60 * 1000;
/** How old the saved copy gets before the API is asked whether there's a newer one. */
export const SAVED_TTL_MS = 60 * 60 * 1000;

/** The Pokémon list can't be loaded at all (production without an API key). */
export class PokemonDataUnavailable extends Error {}

/**
 * Runs a task after the response has been sent, keeping the server alive until it finishes
 * (Next's `after()`). The default just starts it, which is enough on a long-running server.
 */
export type RunLater = (task: () => Promise<void>) => void;
const startNow: RunLater = (task) => void task();

type Memory = { entries: PokemonEntry[]; hash: string | null; until: number };
type State = {
  memory: Memory | null;
  pending: Promise<PokemonEntry[]> | null;
  /** Whether this instance is already asking the API for a newer list in the background. */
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

/**
 * The saved list's id. Bump it when PokemonEntry gains fields or parsing changes, so copies saved
 * before aren't used, and run `npm run data:pokemon-snapshot`: v2 added base stats and moves, v3 form-change moves (Behemoth Blade…), v5 moves listed by number (Plasma Fists…) and Secret Sword, v6 non-TM moves (Dragon Ascent), v7 Roar of Time and Spacial Rend, v8 Kowtow Cleave, v9 Darkrai's Foul Play, v10 formOnly, v11 event-year costumes and unlisted "S" forms, v12 costume names without a lone "1".
 */
export const CACHE_ID = "index-v12";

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

/** Tells one list from another: the same Pokémon with the same data give the same hash. */
export const listHash = (entries: readonly PokemonEntry[]) =>
  createHash("sha256").update(JSON.stringify(entries)).digest("hex").slice(0, 32);

type Snapshot = { id: string; hash: string; entries: PokemonEntry[] };
/** The list this deployment carries, made by scripts/pokemon-snapshot.mts. */
const loadSnapshot = async () => (await import("./snapshot.json")).default as unknown as Snapshot;

/**
 * Asks the API for a newer list than the saved one, and saves it (MongoDB and this instance's
 * memory). When there's nothing new, only notes that it asked.
 */
async function refresh(): Promise<void> {
  const saved = await PokemonCacheModel.findById(CACHE_ID, "hash etag").lean();
  const answer = await fetchIfChanged("/pokemon?full=true", saved?.etag);
  const fetchedAt = new Date();
  const until = fetchedAt.getTime() + MEMORY_TTL_MS;

  const entries = answer && parsePokemonList(answer.body);
  if (entries?.length === 0) throw new Error("pokemon-go-api returned no Pokémon");
  const hash = entries ? listHash(entries) : (saved?.hash ?? null);
  const isNew = entries && hash !== saved?.hash;
  await PokemonCacheModel.updateOne(
    { _id: CACHE_ID },
    { $set: { fetchedAt, ...(answer && { etag: answer.etag }), ...(isNew && { entries, hash }) } },
    { upsert: !!isNew },
  );

  if (isNew) state.memory = { entries: serve(entries), hash, until };
  else if (state.memory?.hash === hash) state.memory.until = until;
  // Another instance saved a list this one hasn't read yet: read it on the next request.
  else state.memory = null;
}

/** Looks for a newer list without making anyone wait (once at a time per instance). */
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

async function load(runLater: RunLater): Promise<Memory> {
  if (!hasApiKey()) {
    if (process.env.NODE_ENV === "production") {
      throw new PokemonDataUnavailable("POKEMON_API_KEY isn't set");
    }
    return { entries: serve(SAMPLE_POKEMON), hash: null, until: Date.now() + MEMORY_TTL_MS };
  }
  await connectDb();
  const [snapshot, saved] = await Promise.all([
    loadSnapshot(),
    PokemonCacheModel.findById(CACHE_ID, "fetchedAt hash").lean(),
  ]);
  let list: { entries: PokemonEntry[]; hash?: string | null } = snapshot;
  if (saved && saved.hash !== snapshot.hash) {
    list = (await PokemonCacheModel.findById(CACHE_ID, "entries hash").lean()) ?? snapshot;
  }
  const old = !saved || Date.now() - saved.fetchedAt.getTime() >= SAVED_TTL_MS;
  if (old) refreshLater(runLater);
  return {
    entries: serve(list.entries),
    hash: list.hash ?? null,
    until: Date.now() + (old ? OLD_MEMORY_MS : MEMORY_TTL_MS),
  };
}

const inMemory = () =>
  state.memory && Date.now() < state.memory.until ? state.memory.entries : null;

/**
 * Every Pokémon and form Celadon knows about. `runLater` runs the check for a newer list after
 * the response (see RunLater).
 */
export async function pokemonIndex(runLater: RunLater = startNow): Promise<PokemonEntry[]> {
  const entries = inMemory();
  if (entries) return entries;
  // One load at a time: many requests arriving together share the same database read.
  state.pending ??= load(runLater)
    .then((loaded) => {
      // A background refresh that already finished has put a newer list in memory.
      const newer = inMemory();
      if (newer) return newer;
      state.memory = loaded;
      return loaded.entries;
    })
    .finally(() => {
      state.pending = null;
    });
  return state.pending;
}
