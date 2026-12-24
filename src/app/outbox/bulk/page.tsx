import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { Outbox } from "@/client/components/Outbox";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Bulk Outbox" };

/** The Outbox's Bulk page: bulk Pokémon each account will send, shown only here. */
export default async function BulkOutboxPage() {
  const user = await requireUser("/outbox/bulk");
  return (
    <AppShell user={user} path="/outbox/bulk">
      <Outbox bulk />
    </AppShell>
  );
}
