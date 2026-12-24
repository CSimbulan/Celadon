import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/client/components/AppShell";
import { WishlistTracker } from "@/client/components/WishlistTracker";
import { isScopeId } from "@/lib/scope-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Wishlist" };

type Props = { params: Promise<{ pageId: string }> };

/** One of the owner's Wishlist pages: the columns its filter picks, in its own order. */
export default async function WishlistOwnPage({ params }: Props) {
  const { pageId } = await params;
  if (!isScopeId(pageId)) notFound();
  const user = await requireUser(`/wishlist/pages/${pageId}`);
  return (
    <AppShell user={user} path={`/wishlist/pages/${pageId}`}>
      <WishlistTracker pageId={pageId} />
    </AppShell>
  );
}
