import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { UnownTracker } from "@/client/components/UnownTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Unown" };

type Props = { params: Promise<{ id: string }> };

/** The Unown tracker, filtered to one account or group (picked in the side nav). */
export default async function UnownScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/unown/${id}`);
  return (
    <AppShell user={user} path={`/unown/${id}`}>
      <UnownTracker scopeId={id} />
    </AppShell>
  );
}
