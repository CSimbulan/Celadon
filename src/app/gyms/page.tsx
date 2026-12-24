import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { GymsTracker } from "@/client/components/GymsTracker";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Gyms" };

/** Where each account has a Pokémon in a gym, and for how long. */
export default async function GymsPage() {
  const user = await requireUser("/gyms");
  return (
    <AppShell user={user} path="/gyms">
      <GymsTracker />
    </AppShell>
  );
}
