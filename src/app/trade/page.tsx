import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { TradeFodder } from "@/client/components/TradeFodder";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Trade Fodder" };

/** The Pokémon each account has to trade. */
export default async function TradePage() {
  const user = await requireUser("/trade");
  return (
    <AppShell user={user}>
      <TradeFodder />
    </AppShell>
  );
}
