import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { BattleParties } from "@/client/components/BattleParties";
import { BattleTypeView } from "@/client/components/BattleTypeView";
import { partyTypeFromSlug, partyTypeLabel, partyTypeSlug } from "@/lib/battle";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const type = partyTypeFromSlug((await params).slug);
  return { title: type ? `${partyTypeLabel(type)} Parties` : "Battle Parties" };
}

/**
 * Either one party type's parties across every account, a card each (/battle/fire,
 * /battle/generic), or the Battle Parties grid filtered to one account or group (/battle/<id>,
 * picked in the side nav). Type slugs are words and ids are hex, so they can't clash. On a type
 * page, `?pokemon=<id>` (a note's link) opens that party Pokémon's details.
 */
export default async function BattleSlugPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { pokemon } = await searchParams;
  const type = partyTypeFromSlug(slug);
  if (type) {
    const user = await requireUser(`/battle/${partyTypeSlug(type)}`);
    return (
      <AppShell user={user} path={`/battle/${partyTypeSlug(type)}`}>
        <BattleTypeView
          type={type}
          openPokemon={typeof pokemon === "string" ? pokemon : undefined}
        />
      </AppShell>
    );
  }
  if (!isScopeId(slug)) notFound();
  const user = await requireUser(`/battle/${slug}`);
  return (
    <AppShell user={user} path={`/battle/${slug}`}>
      <BattleParties scopeId={slug} />
    </AppShell>
  );
}
