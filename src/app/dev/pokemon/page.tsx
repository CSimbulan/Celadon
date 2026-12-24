import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { PokemonPickerPreview } from "@/client/components/PokemonPickerPreview";
import { devLoginEnabled } from "@/server/auth/config";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Pokémon Picker" };

/**
 * Development only (like the dev login): tries the Pokémon picker before the trackers use it,
 * and shows where the Pokémon data is coming from. 404 in production.
 */
export default async function PokemonPickerPage() {
  if (!devLoginEnabled) notFound();
  const user = await requireUser("/dev/pokemon");
  const source = process.env.POKEMON_API_KEY?.trim()
    ? "pokemon-go-api (live)"
    : "the built-in sample list (no POKEMON_API_KEY)";
  return (
    <AppShell user={user} path="/dev/pokemon">
      <PokemonPickerPreview source={source} />
    </AppShell>
  );
}
