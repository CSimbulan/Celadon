// npm run stop: stops every process started from this project folder that's still running:
// dev servers (npm run dev, dev:memory), test runs (Playwright and its browsers, Vitest), and
// their MongoDB servers. Use it when something seems stuck or the computer slows down after an
// interrupted run. It never touches processes from other folders. `--dry-run` lists what it would
// stop without stopping anything.

import { fileURLToPath } from "node:url";
import { ancestorsOf, killTree, listProcesses } from "./processes.mjs";

const root = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
const inRoot = (command: string) => command.toLowerCase().includes(root.toLowerCase());

const processes = listProcesses();
// Never this command itself, what's running it (npm, tsx), or what it started (tsx's esbuild).
const self = new Set([process.pid, ...ancestorsOf(process.pid, processes)]);
const mine = new Set([process.pid]);
for (let grew = true; grew;) {
  grew = false;
  for (const p of processes) {
    if (mine.has(p.ppid) && !mine.has(p.pid)) {
      mine.add(p.pid);
      self.add(p.pid);
      grew = true;
    }
  }
}
const ours = processes.filter((p) => !self.has(p.pid) && inRoot(p.command));
const ourPids = new Set(ours.map((p) => p.pid));
// Only the top of each tree: stopping it stops what it started.
const tops = ours.filter((p) => !ourPids.has(p.ppid));

const describe = (command: string) => {
  if (command.includes("@playwright")) return "Playwright test run";
  if (command.includes("vitest")) return "Vitest run";
  if (command.includes("dev-memory")) return "dev:memory server";
  if (command.includes("mongod")) return "MongoDB (tests)";
  if (command.includes("next")) return "Next.js dev server";
  return "Other project process";
};

const dryRun = process.argv.includes("--dry-run");

if (tops.length === 0) {
  console.log("Nothing from this project is running.");
} else {
  for (const p of tops) {
    if (dryRun) {
      console.log(`Would stop ${describe(p.command)} (process ${p.pid}, ${p.name}): ${p.command}`);
      continue;
    }
    killTree(p.pid);
    console.log(`Stopped ${describe(p.command)} (process ${p.pid}) and what it started.`);
  }
}
