import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { HomeTab } from "@/client/components/HomeTab";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Home" };

type Props = { params: Promise<{ id: string }> };

/** Home, filtered to one account or group (picked in the side nav). */
export default async function HomeScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/home/${id}`);
  return (
    <AppShell user={user} path={`/home/${id}`}>
      <HomeTab scopeId={id} />
    </AppShell>
  );
}
