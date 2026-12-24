import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { GymsTracker } from "@/client/components/GymsTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Gyms" };

type Props = { params: Promise<{ id: string }> };

/** The Gyms page, filtered to one account or group (picked in the side nav). */
export default async function GymsScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/gyms/${id}`);
  return (
    <AppShell user={user} path={`/gyms/${id}`}>
      <GymsTracker scopeId={id} />
    </AppShell>
  );
}
