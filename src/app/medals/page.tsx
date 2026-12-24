import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { MedalsTracker } from "@/client/components/MedalsTracker";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Medals" };

/** Each account's progress on each medal. */
export default async function MedalsPage() {
  const user = await requireUser("/medals");
  return (
    <AppShell user={user} path="/medals">
      <MedalsTracker />
    </AppShell>
  );
}
