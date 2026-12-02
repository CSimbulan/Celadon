// npm run clean: deletes Next's development cache (.next), which rebuilds itself on the next
// start (the first pages are slower). Refuses while anything from this folder is running, since
// a running dev server is using it. See next-cache.mts for why.

import { rmSync } from "node:fs";
import { cacheDir, cacheSize, formatSize } from "./next-cache.mjs";
import { projectProcesses } from "./processes.mjs";

const running = projectProcesses();
if (running.length > 0) {
  console.error(
    `Something from this project is still running (${running.length} process tree${running.length > 1 ? "s" : ""}). ` +
      "Stop it first (npm run stop -- --dry-run lists it).",
  );
  process.exit(1);
}

const size = cacheSize();
rmSync(cacheDir, { recursive: true, force: true });
console.log(size > 0 ? `Deleted .next (${formatSize(size)}).` : "No .next cache to delete.");
