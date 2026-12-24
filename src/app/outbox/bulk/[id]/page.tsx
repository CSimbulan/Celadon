import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { Outbox } from "@/client/components/Outbox";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Bulk Outbox" };

type Props = { params: Promise<{ id: string }> };

/** The Bulk Outbox, filtered to one account or group (picked in the side nav). */
export default async function BulkOutboxScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/outbox/bulk/${id}`);
  return (
    <AppShell user={user} path={`/outbox/bulk/${id}`}>
      <Outbox bulk scopeId={id} />
    </AppShell>
  );
}
