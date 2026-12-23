// Saves the Pokémon list every deployment carries (src/server/pokemon/snapshot.json), so nobody
// waits for pokemon-go-api to wake up when there's no saved copy in MongoDB (see
// src/server/pokemon/index.ts).
//
// Run `npm run data:pokemon-snapshot` whenever CACHE_ID changes (a test fails until you do), and
// after the API gets a new game master if you like. It asks the API, with POKEMON_API_KEY from
// .env.local. To use an answer of `GET /pokemon?full=true` saved in a file instead, add its path:
// `npm run data:pokemon-snapshot -- pokemon.json`.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CACHE_ID, listHash } from "../src/server/pokemon";
import { fetchFromApi, hasApiKey } from "../src/server/pokemon/api";
import { parsePokemonList } from "../src/server/pokemon/parse";

const FILE = "src/server/pokemon/snapshot.json";

const [file] = process.argv.slice(2);
if (!file && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!file && !hasApiKey()) {
  console.error("Set POKEMON_API_KEY in .env.local, or give a file with the API's answer.");
  process.exit(1);
}
if (!file) console.log("Asking pokemon-go-api (it can take a minute to wake up)...");
const answer: unknown = file
  ? JSON.parse(readFileSync(file, "utf8"))
  : await fetchFromApi("/pokemon?full=true");

const entries = parsePokemonList(answer);
if (entries.length === 0) throw new Error("There are no Pokémon in that answer.");
// One Pokémon per line, so a diff shows which ones changed.
const lines = entries.map((entry) => JSON.stringify(entry)).join(",\n");
const head = `"id":${JSON.stringify(CACHE_ID)},"hash":${JSON.stringify(listHash(entries))}`;
writeFileSync(FILE, `{${head},"entries":[\n${lines}\n]}\n`);
console.log(`${FILE}: ${entries.length} Pokémon and forms (${CACHE_ID})`);
