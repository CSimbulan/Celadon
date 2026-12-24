import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { WishlistTracker } from "@/client/components/WishlistTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Wishlist" };

type Props = { params: Promise<{ pageId: string; id: string }> };

/** One of the owner's Wishlist pages, filtered to one account or group (picked in the side nav). */
export default async function WishlistOwnPageScoped({ params }: Props) {
  const { pageId, id } = await params;
  if (!isScopeId(pageId) || !isScopeId(id)) notFound();
  const user = await requireUser(`/wishlist/pages/${pageId}/${id}`);
  return (
    <AppShell user={user} path={`/wishlist/pages/${pageId}/${id}`}>
      <WishlistTracker pageId={pageId} scopeId={id} />
    </AppShell>
  );
}
