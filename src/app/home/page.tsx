import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { HomeTab } from "@/client/components/HomeTab";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Home" };

/** Home: what needs doing across every account. */
export default async function HomePage() {
  const user = await requireUser("/home");
  return (
    <AppShell user={user} path="/home">
      <HomeTab />
    </AppShell>
  );
}
