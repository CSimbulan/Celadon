import Link from "next/link";
import type { ReactNode } from "react";
import type { SignedInUser } from "@/server/auth/session";
import { ConfirmEmailBanner } from "./AuthForms";
import { LogoMark } from "./Logo";
import { Providers } from "./Providers";
import { TabNav } from "./TabNav";
import { UserMenu } from "./UserMenu";

/**
 * The frame of every signed-in page: the top bar (logo, dashboard tabs, account menu), the
 * confirm-your-email banner when needed, then the page.
 */
export function AppShell({ user, children }: { user: SignedInUser; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-border bg-surface sticky top-0 z-10 border-b">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4">
          <Link href="/accounts" className="flex shrink-0 items-center gap-2 font-semibold">
            <LogoMark size={28} />
            <span className="hidden sm:inline">Celadon</span>
          </Link>
          <TabNav />
          <div className="ml-auto shrink-0">
            <UserMenu name={user.name} email={user.email} />
          </div>
        </div>
        {!user.verified && <ConfirmEmailBanner email={user.email} />}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Providers userId={user.id}>{children}</Providers>
      </main>
    </div>
  );
}

/** A page heading with an optional line under it. */
export function PageTitle({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="text-muted mt-1 text-sm">{subtitle}</p>}
    </div>
  );
}
