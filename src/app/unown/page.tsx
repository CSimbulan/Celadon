import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { UnownTracker } from "@/client/components/UnownTracker";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Unown" };

/** Which Unown letters each account has, per kind. */
export default async function UnownPage() {
  const user = await requireUser("/unown");
  return (
    <AppShell user={user} path="/unown">
      <UnownTracker />
    </AppShell>
  );
}
