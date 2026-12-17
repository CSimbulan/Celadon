"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { tabHref } from "@/lib/scope-path";
import { DASHBOARD_TABS } from "@/lib/tabs";

/** The celadon gradient (see CeladonGradient) as the selected tab's underline. */
function Underline() {
  return (
    <span
      aria-hidden
      className="from-brand via-celadon-blue to-gold absolute inset-x-0 -bottom-0.5 h-1 bg-linear-to-r"
    />
  );
}

/**
 * The dashboard tabs in the top bar. From tablet width up they're a row of tabs; on phones, a
 * dropdown named after the tab you're on. Tabs whose page isn't built yet are left out (see
 * DASHBOARD_TABS). While the page is filtered to one account or group (`/outbox/<id>`), the tabs
 * keep that filter.
 */
export function TabNav() {
  const pathname = usePathname();
  const tabs = DASHBOARD_TABS.filter((tab) => tab.ready).map((tab) => ({
    ...tab,
    to: tabHref(tab.href, pathname),
    current: pathname === tab.href || pathname.startsWith(`${tab.href}/`),
  }));
  const currentTab = tabs.find((tab) => tab.current);

  return (
    <nav aria-label="Dashboard" className="-mb-px flex min-w-0 flex-1 self-stretch">
      <div className="hidden min-w-0 flex-1 overflow-x-auto md:flex">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.to}
            aria-current={tab.current ? "page" : undefined}
            className={
              "relative flex shrink-0 items-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap " +
              (tab.current
                ? "bg-highlight text-brand-text font-semibold"
                : "text-muted hover:text-foreground hover:bg-highlight/50")
            }
          >
            {tab.label}
            {tab.current && <Underline />}
          </Link>
        ))}
      </div>

      <Menu>
        <MenuButton
          aria-label={currentTab ? `Tab: ${currentTab.label}` : "Tabs"}
          className={
            "relative flex min-w-0 items-center gap-1 border-b-2 border-transparent px-3 text-sm font-semibold outline-none hover:underline data-focus:underline md:hidden " +
            (currentTab ? "bg-highlight text-brand-text" : "text-muted")
          }
        >
          <span className="truncate">{currentTab?.label ?? "Tabs"}</span>
          <ChevronDown size={16} aria-hidden className="shrink-0" />
          {currentTab && <Underline />}
        </MenuButton>
        <MenuItems
          anchor="bottom start"
          className="border-border bg-surface z-20 mt-1 w-56 rounded-xl border p-1 shadow-lg outline-none"
        >
          {tabs.map((tab) => (
            <MenuItem key={tab.href}>
              <Link
                href={tab.to}
                aria-current={tab.current ? "page" : undefined}
                className={
                  "data-focus:bg-highlight flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm " +
                  (tab.current ? "text-brand-text font-semibold" : "")
                }
              >
                {tab.label}
                {tab.current && <Check size={16} aria-hidden className="ml-auto" />}
              </Link>
            </MenuItem>
          ))}
        </MenuItems>
      </Menu>
    </nav>
  );
}
