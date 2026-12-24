import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { BattleParties } from "@/client/components/BattleParties";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Battle Parties" };

/** Each account's best attackers of each type, rated by hand. */
export default async function BattlePage() {
  const user = await requireUser("/battle");
  return (
    <AppShell user={user} path="/battle">
      <BattleParties />
    </AppShell>
  );
}
