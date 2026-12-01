import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { BattleTypeView } from "@/client/components/BattleTypeView";
import { TYPE_INFO, typeFromSlug, typeSlug } from "@/lib/pokemon-types";
import { requireUser } from "@/server/auth/session";

type Props = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const type = typeFromSlug((await params).type);
  return { title: type ? `${TYPE_INFO[type].label} Parties` : "Battle Parties" };
}

/** One type's battle parties across every account, a card each (/battle/fire). */
export default async function BattleTypePage({ params }: Props) {
  const type = typeFromSlug((await params).type);
  if (!type) notFound();
  const user = await requireUser(`/battle/${typeSlug(type)}`);
  return (
    <AppShell user={user}>
      <BattleTypeView type={type} />
    </AppShell>
  );
}
