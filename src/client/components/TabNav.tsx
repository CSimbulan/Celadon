"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DASHBOARD_TABS } from "@/lib/tabs";

/**
 * The dashboard tabs in the top bar. On phones the row scrolls sideways instead of wrapping.
 * Tabs whose page isn't built yet are left out (see DASHBOARD_TABS).
 */
export function TabNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="-mb-px flex min-w-0 flex-1 self-stretch overflow-x-auto">
      {DASHBOARD_TABS.filter((tab) => tab.ready).map((tab) => {
        const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={current ? "page" : undefined}
            className={
              "flex shrink-0 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap " +
              (current
                ? "border-brand text-brand-text"
                : "text-muted hover:text-foreground border-transparent")
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
