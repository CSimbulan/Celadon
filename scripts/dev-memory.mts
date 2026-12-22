// Runs `next dev` against a throwaway in-memory MongoDB with dev login on.
// Used for browser checks and by the Playwright tests, so they never touch a real database.
// Data is lost when it stops. Emails are printed to the log unless run with --send-email
// (npm run dev:memory:email), which keeps BREVO_API_KEY from .env.local so they're really sent.
// Pokémon come from the built-in sample list unless run with --live-pokemon
// (npm run dev:memory:pokemon), which keeps POKEMON_API_KEY so the real API is used; tests rely
// on the sample list. The Rising Star Tracker's raid bosses follow the same switch.
//
// It shuts down everything it started (next dev, next-server, MongoDB) when it's stopped, and
// also when whatever launched it disappears (an interrupted Playwright run, a closed terminal):
// on Windows those used to keep running in the background.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { MongoMemoryServer } from "mongodb-memory-server";
import { warnIfLargeCache } from "./next-cache.mjs";
import { ancestorsOf, isRunning, killTree } from "./processes.mjs";

warnIfLargeCache();

const port = process.env.PORT ?? "3000";
const sendEmail = process.argv.includes("--send-email");
const livePokemon = process.argv.includes("--live-pokemon");
const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri("celadon");
console.log(`In-memory MongoDB at ${uri}`);

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "dev", "--port", port], {
  stdio: "inherit",
  env: {
    ...process.env,
    // Process env wins over .env.local, so this never touches the Atlas database.
    MONGODB_URI: uri,
    AUTH_DEV_LOGIN: "true",
    AUTH_SECRET: process.env.AUTH_SECRET || randomBytes(32).toString("base64"),
    // Real email only when asked for: otherwise emails go to the server log instead.
    ...(sendEmail ? {} : { BREVO_API_KEY: "" }),
    // The real Pokémon API only when asked for: otherwise the sample list (fast, and what tests expect).
    ...(livePokemon ? {} : { POKEMON_API_KEY: "" }),
    // Likewise the raid bosses (src/server/raids): a made-up rotation, unless on the real API.
    RAID_FEED: livePokemon ? "" : "sample",
    // Emailed links and Auth.js callbacks point at this server, whatever .env.local says.
    AUTH_URL: `http://localhost:${port}`,
  },
});

let stopping = false;
/** Stop next dev and everything under it (next-server), then MongoDB, then this script. */
async function shutdown(code: number, reason?: string) {
  if (stopping) return;
  stopping = true;
  if (reason) console.log(`[dev:memory] ${reason}: stopping the dev server and database.`);
  if (child.pid && child.exitCode === null) killTree(child.pid);
  await mongo.stop().catch(() => {});
  process.exit(code);
}

child.on("exit", (code) => void shutdown(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => void shutdown(0));
}

// Watch the chain of whatever started this: tsx, the shell npm uses, npm, and above it the
// Playwright run or terminal (up to five levels). If any of them disappears without stopping us
// first, nobody is left to use this server. Watching only the nearest two missed an interrupted
// Playwright run: tsx and npm's shell kept running after the runner above them was killed.
const launchers = ancestorsOf(process.pid).slice(0, 5);
setInterval(() => {
  if (launchers.some((pid) => !isRunning(pid))) void shutdown(0, "Whatever started this stopped");
}, 2000).unref();
