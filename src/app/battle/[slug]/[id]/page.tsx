import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { BattleTypeView } from "@/client/components/BattleTypeView";
import { partyTypeFromSlug, partyTypeLabel, partyTypeSlug } from "@/lib/battle";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

type Props = {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const type = partyTypeFromSlug((await params).slug);
  return { title: type ? `${partyTypeLabel(type)} Parties` : "Battle Parties" };
}

/** One party type's parties (/battle/fire/<id>), filtered to one account or group. A note's
 * link adds `?pokemon=<id>` to open that party Pokémon's details. */
export default async function BattleTypeScopedPage({ params, searchParams }: Props) {
  const { slug, id } = await params;
  const { pokemon } = await searchParams;
  const type = partyTypeFromSlug(slug);
  if (!type || !isScopeId(id)) notFound();
  const user = await requireUser(`/battle/${partyTypeSlug(type)}/${id}`);
  return (
    <AppShell user={user} path={`/battle/${partyTypeSlug(type)}/${id}`}>
      <BattleTypeView
        type={type}
        scopeId={id}
        openPokemon={typeof pokemon === "string" ? pokemon : undefined}
      />
    </AppShell>
  );
}
