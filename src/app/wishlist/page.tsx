import type { Metadata } from "next";
import { AppShell } from "@/client/components/AppShell";
import { WishlistTracker } from "@/client/components/WishlistTracker";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Wishlist" };

/** What each account still needs: chosen Pokémon as columns, boxes per account. */
export default async function WishlistPage() {
  const user = await requireUser("/wishlist");
  return (
    <AppShell user={user} path="/wishlist">
      <WishlistTracker />
    </AppShell>
  );
}
