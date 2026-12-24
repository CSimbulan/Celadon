import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { Outbox } from "@/client/components/Outbox";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Outbox" };

/** The Pokémon each account will send to the main account (stored as Trade Fodder). */
export default async function OutboxPage() {
  const user = await requireUser("/outbox");
  return (
    <AppShell user={user} path="/outbox">
      <Outbox />
    </AppShell>
  );
}
