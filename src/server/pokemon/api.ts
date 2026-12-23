// Asks pokemon-go-api (POKEMON_API_URL, with POKEMON_API_KEY) for the Pokémon list (index.ts) and
// the current raid bosses (src/server/raids). Both keep what they get, because it sleeps on
// Render's free plan and can take a minute to wake. Framework-free, like the rest of src/server.

const DEFAULT_API_URL = "https://pokemon-go-api.onrender.com";
/** Long enough for Render's free plan to wake up. */
const FETCH_TIMEOUT_MS = 120_000;

/** Without a key, development and tests use the built-in samples; production has nothing. */
export const hasApiKey = () => !!process.env.POKEMON_API_KEY?.trim();

/** The API's answer to `path` ("/pokemon?full=true"). Throws if it can't be reached or refuses. */
export async function fetchFromApi(path: string): Promise<unknown> {
  const base = (process.env.POKEMON_API_URL?.trim() || DEFAULT_API_URL).replace(/\/$/, "");
  const res = await fetch(`${base}${path}`, {
    headers: { "X-API-Key": process.env.POKEMON_API_KEY!, accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`pokemon-go-api answered ${res.status}`);
  return res.json();
}
