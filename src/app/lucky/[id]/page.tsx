import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { LuckyChart } from "@/client/components/LuckyChart";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Lucky Chart" };

type Props = { params: Promise<{ id: string }> };

/** The Lucky Chart, filtered to one account or group (picked in the side nav). */
export default async function LuckyScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/lucky/${id}`);
  return (
    <AppShell user={user} path={`/lucky/${id}`}>
      <LuckyChart scopeId={id} />
    </AppShell>
  );
}
