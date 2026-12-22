// Where the current raid bosses come from, and how they're kept.
//
// ScrapedDuck (https://github.com/bigfoott/ScrapedDuck) publishes LeekDuck.com's raid list as a
// file on GitHub. GitHub allows 5,000 requests an hour per address, and ScrapedDuck asks for one
// every 5 minutes at most, a credit to both sites, and no paywall or ads on what uses it. Celadon
// asks about once an hour in all, however many people look:
//   1. in memory on this server instance (10 minutes);
//   2. in MongoDB (RaidBossCache), shared by every instance: good for an hour;
//   3. from the feed, by the one instance that claims the refresh. The others keep the saved copy.
// If the feed can't be reached or comes back empty, the saved copy keeps being used and the feed
// is tried again after 10 minutes. RAID_FEED=sample uses a made-up rotation instead (dev:memory,
// tests). Framework-free, like the rest of src/server.

import { connectDb } from "../db/connect";
import { RaidBossCacheModel, type RaidBossCacheDoc } from "../db/models";
import { parseRaidFeed, type FeedBoss } from "./parse";
import { SAMPLE_RAIDS } from "./sample";

export const RAID_FEED_URL =
  "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.min.json";
export const RAIDS_MEMORY_MS = 10 * 60 * 1000;
export const RAIDS_SAVED_MS = 60 * 60 * 1000;
/** How long to leave the feed alone after a try that failed (or is still going). */
export const RAIDS_RETRY_MS = 10 * 60 * 1000;
/** How long an instance keeps an old copy while another one (or a later try) gets a new one. */
export const RAIDS_OLD_MEMORY_MS = 60 * 1000;
const FETCH_TIMEOUT_MS = 5_000;

/** The saved document's id. Bump it when FeedBoss changes, so older copies aren't used. */
export const RAID_CACHE_ID = "raids-v1";

/** There are no raid bosses to show: nothing saved, and the feed can't be reached. */
export class RaidDataUnavailable extends Error {}

export type RaidFeed = { bosses: FeedBoss[]; fetchedAt: Date };

type State = {
  memory: { feed: RaidFeed; until: number } | null;
  pending: Promise<RaidFeed> | null;
};
const state = ((globalThis as { __celadonRaids?: State }).__celadonRaids ??= {
  memory: null,
  pending: null,
});

/** Forget the in-memory copy (tests). */
export function resetRaidMemory() {
  state.memory = null;
  state.pending = null;
}

async function fetchFeed(): Promise<FeedBoss[]> {
  const res = await fetch(RAID_FEED_URL, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ScrapedDuck answered ${res.status}`);
  const bosses = parseRaidFeed(await res.json());
  if (bosses.length === 0) throw new Error("ScrapedDuck returned no raid bosses");
  return bosses;
}

/**
 * Takes the refresh for this instance, if it's due and no other instance has. Whoever takes it
 * puts the next try off at once, so nobody else asks the feed meanwhile.
 */
async function claimRefresh(now: number): Promise<boolean> {
  try {
    const { matchedCount, upsertedCount } = await RaidBossCacheModel.updateOne(
      { _id: RAID_CACHE_ID, nextTryAt: { $lte: new Date(now) } },
      { $set: { nextTryAt: new Date(now + RAIDS_RETRY_MS) } },
      { upsert: true },
    );
    return matchedCount + upsertedCount > 0;
  } catch (err) {
    // It's there but not due, so the upsert tried to add it again: someone else has it.
    if ((err as { code?: number }).code === 11000) return false;
    throw err;
  }
}

const savedFeed = (doc: RaidBossCacheDoc | null): RaidFeed | null =>
  doc?.fetchedAt && doc.bosses?.length ? { bosses: doc.bosses, fetchedAt: doc.fetchedAt } : null;

async function load(): Promise<{ feed: RaidFeed; until: number }> {
  await connectDb();
  const now = Date.now();
  const saved = savedFeed(
    await RaidBossCacheModel.findById(RAID_CACHE_ID).lean<RaidBossCacheDoc>(),
  );
  if (saved && now - saved.fetchedAt.getTime() < RAIDS_SAVED_MS) {
    return { feed: saved, until: now + RAIDS_MEMORY_MS };
  }
  if (await claimRefresh(now)) {
    try {
      const feed = { bosses: await fetchFeed(), fetchedAt: new Date(now) };
      await RaidBossCacheModel.updateOne(
        { _id: RAID_CACHE_ID },
        { $set: { ...feed, nextTryAt: new Date(now + RAIDS_SAVED_MS) } },
      );
      return { feed, until: now + RAIDS_MEMORY_MS };
    } catch (err) {
      console.error("[raids] Couldn't refresh the raid bosses:", err);
    }
  }
  if (saved) return { feed: saved, until: now + RAIDS_OLD_MEMORY_MS };
  throw new RaidDataUnavailable("No raid bosses are saved and the feed couldn't be reached");
}

/** The bosses in raids now, as last fetched. */
export async function raidFeed(): Promise<RaidFeed> {
  if (process.env.RAID_FEED === "sample") {
    return { bosses: parseRaidFeed(SAMPLE_RAIDS), fetchedAt: new Date() };
  }
  if (state.memory && Date.now() < state.memory.until) return state.memory.feed;
  // One load at a time: requests arriving together share it.
  state.pending ??= load()
    .then((loaded) => {
      state.memory = loaded;
      return loaded.feed;
    })
    .finally(() => {
      state.pending = null;
    });
  return state.pending;
}
