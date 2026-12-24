import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { WishlistTracker } from "@/client/components/WishlistTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Wishlist" };

type Props = { params: Promise<{ id: string }> };

/** The Wishlist, filtered to one account or group (picked in the side nav). */
export default async function WishlistScopedPage({ params }: Props) {
  const { id } = await params;
  if (!isScopeId(id)) notFound();
  const user = await requireUser(`/wishlist/${id}`);
  return (
    <AppShell user={user} path={`/wishlist/${id}`}>
      <WishlistTracker scopeId={id} />
    </AppShell>
  );
}
