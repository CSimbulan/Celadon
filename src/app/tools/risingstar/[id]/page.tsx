import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { RisingStarTracker } from "@/client/components/RisingStarTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Rising Star Tracker" };

type Props = { params: Promise<{ id: string }> };

/** One account's raid bosses (now and ever), or the table for one group. */
export default async function RisingStarScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/tools/risingstar/${id}`);
  return (
    <AppShell user={user} path={`/tools/risingstar/${id}`}>
      <RisingStarTracker scopeId={id} />
    </AppShell>
  );
}
