import Link from "next/link";
import type { ReactNode } from "react";
import type { SignedInUser } from "@/server/auth/session";
import { loadPageData } from "@/server/page-data";
import { HOME_PATH } from "@/lib/return-path";
import type { HelpTopic } from "../help/parts";
import { ConfirmEmailBanner } from "./AuthForms";
import { HeadingRow } from "./Help";
import { LogoMark } from "./Logo";
import { Providers } from "./Providers";
import { SideNavButton, SideNavLayout, SideNavProvider } from "./SideNav";
import { TabNav } from "./TabNav";
import { UserMenu } from "./UserMenu";

/**
 * The frame of every signed-in page: the top bar (side menu button, logo, dashboard tabs, account
 * menu), the confirm-your-email banner when needed, then the side nav (groups and accounts) beside
 * the page. `path` is the page's own path: its data is sent along with it (see page-data.ts).
 */
export async function AppShell({
  user,
  path,
  children,
}: {
  user: SignedInUser;
  path: string;
  children: ReactNode;
}) {
  return (
    <Providers userId={user.id} pageData={await loadPageData(user, path)}>
      <SideNavProvider>
        <div className="flex min-h-dvh flex-col">
          <header data-app-header className="border-border bg-surface sticky top-0 z-10 border-b">
            <div className="flex h-14 w-full items-center gap-3 px-4 sm:px-6">
              <SideNavButton />
              <Link href={HOME_PATH} className="flex shrink-0 items-center gap-2 font-semibold">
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
          <SideNavLayout>{children}</SideNavLayout>
        </div>
      </SideNavProvider>
    </Providers>
  );
}

/** A page heading with an optional line under it, and a "?" at the right when given `help`. */
export function PageTitle({
  title,
  subtitle,
  help,
}: {
  title: string;
  subtitle?: ReactNode;
  help?: HelpTopic;
}) {
  const heading = (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="text-muted mt-1 text-sm">{subtitle}</p>}
    </>
  );
  return (
    <div className="mb-6">{help ? <HeadingRow help={help}>{heading}</HeadingRow> : heading}</div>
  );
}
