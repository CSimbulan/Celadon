import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { LuckyChart } from "@/client/components/LuckyChart";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Lucky Chart" };

/** Which of the owner's accounts are lucky friends with each other. */
export default async function LuckyPage() {
  const user = await requireUser("/lucky");
  return (
    <AppShell user={user} path="/lucky">
      <LuckyChart />
    </AppShell>
  );
}
