import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { GeneralTab } from "@/client/components/GeneralTab";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "General" };

type Props = { params: Promise<{ id: string }> };

/** The General tab, filtered to one account or group (picked in the side nav). */
export default async function GeneralScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/accounts/${id}`);
  return (
    <AppShell user={user}>
      <GeneralTab scopeId={id} />
    </AppShell>
  );
}
