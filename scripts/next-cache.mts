// Next's development cache (.next). It grows with every dev server start and test run; at
// 1.1 GB it made next-server use 5 GB of memory, pages hang on "Loading…" and sign-in reload in
// a loop, so most e2e tests failed. `npm run clean` deletes it (it rebuilds itself).

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { projectRoot } from "./processes.mjs";

export const cacheDir = join(projectRoot, ".next");

/** Warn above this size. */
const WARN_BYTES = 1024 ** 3;

/** The cache's size in bytes (0 if it doesn't exist). */
export function cacheSize(dir = cacheDir): number {
  let total = 0;
  try {
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) total += statSync(join(entry.parentPath, entry.name)).size;
    }
  } catch {
    // Missing, or a file vanished while counting: a rough size is enough.
  }
  return total;
}

export const formatSize = (bytes: number) =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : `${Math.round(bytes / 1024 ** 2)} MB`;

/** One line on stderr (Playwright shows the dev server's stderr) when the cache is too big. */
export function warnIfLargeCache() {
  const size = cacheSize();
  if (size > WARN_BYTES) {
    console.warn(
      `[cache] .next is ${formatSize(size)}. If pages load slowly or reload in a loop, ` +
        "stop everything and run npm run clean.",
    );
  }
}
