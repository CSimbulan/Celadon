import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { RisingStarTracker } from "@/client/components/RisingStarTracker";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Rising Star Tracker" };

/** Which of the bosses in raids now each account has beaten. */
export default async function RisingStarPage() {
  const user = await requireUser("/tools/risingstar");
  return (
    <AppShell user={user} path="/tools/risingstar">
      <RisingStarTracker />
    </AppShell>
  );
}
