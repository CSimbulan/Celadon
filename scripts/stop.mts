// npm run stop: stops every process started from this project folder that's still running:
// dev servers (npm run dev, dev:memory), test runs (Playwright and its browsers, Vitest), and
// their MongoDB servers. Use it when something seems stuck or the computer slows down after an
// interrupted run. It never touches processes from other folders. `--dry-run` lists what it would
// stop without stopping anything.

import { killTree, projectProcesses } from "./processes.mjs";

const tops = projectProcesses();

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
