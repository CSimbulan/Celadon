import type { Metadata } from "next";
import { AppShell, PageTitle } from "@/client/components/AppShell";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "General" };

/** The General tab. The accounts table and notes feed arrive in Phase 3. */
export default async function AccountsPage() {
  const user = await requireUser("/accounts");
  return (
    <AppShell user={user}>
      <PageTitle
        title="General"
        subtitle={`Welcome${user.name ? `, ${user.name}` : ""}. Your Pokémon GO accounts will appear here.`}
      />
      <div className="border-border text-muted rounded-xl border border-dashed p-8 text-center text-sm">
        No accounts yet.
      </div>
    </AppShell>
  );
}
