import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { BattleTypeView } from "@/client/components/BattleTypeView";
import { partyTypeFromSlug, partyTypeLabel, partyTypeSlug } from "@/lib/battle";
import { requireUser } from "@/server/auth/session";

type Props = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const type = partyTypeFromSlug((await params).type);
  return { title: type ? `${partyTypeLabel(type)} Parties` : "Battle Parties" };
}

/** One party type's parties across every account, a card each (/battle/fire, /battle/generic). */
export default async function BattleTypePage({ params }: Props) {
  const type = partyTypeFromSlug((await params).type);
  if (!type) notFound();
  const user = await requireUser(`/battle/${partyTypeSlug(type)}`);
  return (
    <AppShell user={user}>
      <BattleTypeView type={type} />
    </AppShell>
  );
}
