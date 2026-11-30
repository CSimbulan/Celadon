// Runs `next dev` against a throwaway in-memory MongoDB with dev login on.
// Used for browser checks and by the Playwright tests, so they never touch a real database.
// Data is lost when it stops. Emails are printed to the log unless run with --send-email
// (npm run dev:memory:email), which keeps BREVO_API_KEY from .env.local so they're really sent.
// Pokémon come from the built-in sample list unless run with --live-pokemon
// (npm run dev:memory:pokemon), which keeps POKEMON_API_KEY so the real API is used; tests rely
// on the sample list.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { MongoMemoryServer } from "mongodb-memory-server";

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
    // Emailed links and Auth.js callbacks point at this server, whatever .env.local says.
    AUTH_URL: `http://localhost:${port}`,
  },
});

async function shutdown(code: number) {
  await mongo.stop();
  process.exit(code);
}
child.on("exit", (code) => void shutdown(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => child.kill(signal));
}
