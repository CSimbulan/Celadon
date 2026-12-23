// Where the current raid bosses come from, and how they're kept.
//
// pokemon-go-api's /raids reads LeekDuck.com and picks the rotation that's running. The API sleeps
// on Render's free plan and can take a minute to wake, so what it answers is kept:
//   1. in memory on this server instance (10 minutes);
//   2. in MongoDB (RaidBossCache), shared by every instance;
//   3. from the API, saving the result to 1 and 2.
// A copy is good until the next hour starts, because raids change on the hour. An older one is
// still used straight away, marked `refreshing`, and a newer one is fetched after the response
// (`runLater`); the page asks again until it's there. Only with nothing saved at all does a
// request wait for the API. If the API can't be reached, the older copy keeps being used. Without
// an API key outside production, a made-up rotation is used (development, tests, CI).
// Framework-free, like the rest of src/server.

import { connectDb } from "../db/connect";
import { RaidBossCacheModel, type RaidBossCacheDoc } from "../db/models";
import type { RunLater } from "../pokemon";
import { fetchFromApi, hasApiKey } from "../pokemon/api";
import { parseRaidFeed, type FeedBoss } from "./parse";
import { SAMPLE_RAIDS } from "./sample";

/**
 * Raids change at the same local time everywhere, so which ones are on depends on where you are.
 * Celadon keeps one list for everyone, for this time zone.
 */
export const RAID_TIME_ZONE = "America/New_York";
export const RAIDS_MEMORY_MS = 10 * 60 * 1000;
/** How long an instance keeps an old copy before looking for the newer one another has saved. */
export const RAIDS_OLD_MEMORY_MS = 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** The saved document's id. Bump it when FeedBoss changes, so older copies aren't used. */
export const RAID_CACHE_ID = "raids-v2";

/** There are no raid bosses to show: nothing saved, and the API can't be reached. */
export class RaidDataUnavailable extends Error {}

export type RaidFeed = {
  bosses: FeedBoss[];
  fetchedAt: Date;
  /** This copy is from before the hour, and a newer one is being fetched. */
  refreshing: boolean;
};

type State = {
  memory: { feed: RaidFeed; until: number } | null;
  pending: Promise<RaidFeed> | null;
  /** Whether this instance is already fetching a newer copy in the background. */
  refreshing: boolean;
};
const state = ((globalThis as { __celadonRaids?: State }).__celadonRaids ??= {
  memory: null,
  pending: null,
  refreshing: false,
});

/** Forget the in-memory copy (tests). */
export function resetRaidMemory() {
  state.memory = null;
  state.pending = null;
  state.refreshing = false;
}

/** When the hour a copy was fetched in ends. */
const freshUntil = (fetchedAt: Date) => (Math.floor(fetchedAt.getTime() / HOUR_MS) + 1) * HOUR_MS;

function remember(feed: RaidFeed): RaidFeed {
  // A background refresh that already finished has put a newer copy in memory.
  if (state.memory && state.memory.feed.fetchedAt > feed.fetchedAt) return state.memory.feed;
  const now = Date.now();
  const until = feed.refreshing
    ? now + RAIDS_OLD_MEMORY_MS
    : Math.min(now + RAIDS_MEMORY_MS, freshUntil(feed.fetchedAt));
  state.memory = { feed, until };
  return feed;
}

/** Fetches the bosses from the API and saves them (MongoDB and this instance's memory). */
async function refresh(): Promise<RaidFeed> {
  const query = new URLSearchParams({ timezone: RAID_TIME_ZONE });
  const bosses = parseRaidFeed(await fetchFromApi(`/raids?${query}`));
  if (bosses.length === 0) throw new Error("pokemon-go-api returned no raid bosses");
  const fetchedAt = new Date();
  await RaidBossCacheModel.updateOne(
    { _id: RAID_CACHE_ID },
    { $set: { bosses, fetchedAt } },
    { upsert: true },
  );
  return remember({ bosses, fetchedAt, refreshing: false });
}

/** Refreshes an old saved copy without making anyone wait (once at a time per instance). */
function refreshLater(runLater: RunLater) {
  if (state.refreshing) return;
  state.refreshing = true;
  runLater(async () => {
    try {
      await refresh();
    } catch (err) {
      console.error("[raids] Couldn't refresh the raid bosses:", err);
    } finally {
      state.refreshing = false;
    }
  });
}

async function load(runLater: RunLater): Promise<RaidFeed> {
  await connectDb();
  const saved = await RaidBossCacheModel.findById(RAID_CACHE_ID).lean<RaidBossCacheDoc>();
  if (saved) {
    const refreshing = Date.now() >= freshUntil(saved.fetchedAt);
    if (refreshing) refreshLater(runLater);
    return remember({ bosses: saved.bosses, fetchedAt: saved.fetchedAt, refreshing });
  }
  try {
    return await refresh();
  } catch (err) {
    console.error("[raids] Couldn't load the raid bosses:", err);
    throw new RaidDataUnavailable("pokemon-go-api couldn't be reached");
  }
}

/**
 * The bosses in raids now, as last fetched. `runLater` runs the refresh of an old saved copy after
 * the response (see RunLater).
 */
export async function raidFeed(runLater: RunLater = (task) => void task()): Promise<RaidFeed> {
  if (!hasApiKey()) {
    if (process.env.NODE_ENV === "production") {
      throw new RaidDataUnavailable("POKEMON_API_KEY isn't set");
    }
    return { bosses: parseRaidFeed(SAMPLE_RAIDS), fetchedAt: new Date(), refreshing: false };
  }
  if (state.memory && Date.now() < state.memory.until) return state.memory.feed;
  // One load at a time: requests arriving together share it.
  state.pending ??= load(runLater).finally(() => {
    state.pending = null;
  });
  return state.pending;
}
