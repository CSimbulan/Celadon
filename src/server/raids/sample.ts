// A made-up raid rotation in the API's own shape, for tests, CI and `npm run dev:memory` (whenever
// there's no POKEMON_API_KEY), using Pokémon from the sample list (src/server/pokemon/sample.ts) and one
// it doesn't have (Bronzor).

const boss = (name: string, tier: string, picture: string) => ({
  name,
  tier,
  image: `https://cdn.leekduck.com/assets/img/pokemon_icons/${picture}.icon.png`,
});

export const SAMPLE_RAIDS = [
  boss("Bulbasaur", "1-Star Raids", "pm1"),
  boss("Bronzor", "1-Star Raids", "pm436"),
  boss("Alolan Raichu", "3-Star Raids", "pm26.fALOLA"),
  boss("Lapras", "3-Star Raids", "pm131"),
  boss("Ho-Oh", "5-Star Raids", "pm250"),
  boss("Mega Charizard X", "Mega Raids", "pm6.fMEGA_X"),
  boss("Shadow Eevee", "1-Star Raids", "pm133"),
  boss("Shadow Lapras", "3-Star Raids", "pm131"),
  boss("Shadow Mewtwo", "5-Star Raids", "pm150"),
];
