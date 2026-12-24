import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { GeneralTab } from "@/client/components/GeneralTab";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Accounts" };

/** The Accounts tab: every account, editable in place, and the notes feed. */
export default async function AccountsPage() {
  const user = await requireUser("/accounts");
  return (
    <AppShell user={user} path="/accounts">
      <GeneralTab />
    </AppShell>
  );
}
