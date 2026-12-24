import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { MedalsTracker } from "@/client/components/MedalsTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Medals" };

type Props = { params: Promise<{ id: string }> };

/** The Medals tracker, filtered to one account or group (picked in the side nav). */
export default async function MedalsScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/medals/${id}`);
  return (
    <AppShell user={user} path={`/medals/${id}`}>
      <MedalsTracker scopeId={id} />
    </AppShell>
  );
}
