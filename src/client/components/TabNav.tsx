"use client";

import { Menu, MenuButton, MenuHeading, MenuItem, MenuItems, MenuSection } from "@headlessui/react";
import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { tabHref } from "@/lib/scope-path";
import { DASHBOARD_TABS } from "@/lib/tabs";
import { TOOLS, TOOLS_HREF } from "@/lib/tools";

/** The celadon gradient (see CeladonGradient) as the selected tab's underline. */
function Underline() {
  return (
    <span
      aria-hidden
      className="from-brand via-celadon-blue to-gold absolute inset-x-0 -bottom-0.5 h-1 bg-linear-to-r"
    />
  );
}

type NavLink = { href: string; label: string; to: string; current: boolean };

/** One page in a dropdown, ticked when it's the page you're on. */
function MenuLink({ link }: { link: NavLink }) {
  return (
    <MenuItem>
      <Link
        href={link.to}
        aria-current={link.current ? "page" : undefined}
        className={
          "data-focus:bg-highlight flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm " +
          (link.current ? "text-brand-text font-semibold" : "")
        }
      >
        {link.label}
        {link.current && <Check size={16} aria-hidden className="ml-auto" />}
      </Link>
    </MenuItem>
  );
}

const MENU = "border-border bg-surface z-20 mt-1 w-56 rounded-xl border p-1 shadow-lg outline-none";

/**
 * The dashboard tabs in the top bar, then Tools, a dropdown of smaller pages (src/lib/tools.ts).
 * From tablet width up they're a row; on phones, one dropdown named after the page you're on.
 * Tabs whose page isn't built yet are left out (see DASHBOARD_TABS). While the page is filtered
 * to one account or group (`/outbox/<id>`), the tabs and tools keep that filter.
 */
export function TabNav() {
  const pathname = usePathname();
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const tabs: NavLink[] = DASHBOARD_TABS.filter((tab) => tab.ready).map((tab) => ({
    ...tab,
    to: tabHref(tab.href, pathname),
    current: isOn(tab.href),
  }));
  const tools: NavLink[] = [
    { href: TOOLS_HREF, label: "All Tools", to: TOOLS_HREF, current: pathname === TOOLS_HREF },
    ...TOOLS.map((tool) => ({
      href: tool.href,
      label: tool.label,
      to: tabHref(tool.href, pathname),
      current: isOn(tool.href),
    })),
  ];
  const onTools = isOn(TOOLS_HREF);
  const currentTab = [...tabs, ...tools].find((link) => link.current);

  return (
    <nav aria-label="Dashboard" className="-mb-px flex min-w-0 flex-1 self-stretch">
      {/* Tools stays outside the part that scrolls, so it's always in view. */}
      <div className="hidden min-w-0 overflow-x-auto md:flex">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.to}
            aria-current={tab.current ? "page" : undefined}
            className={
              "relative flex shrink-0 items-center border-b-2 border-transparent px-2 text-sm font-medium whitespace-nowrap xl:px-3 " +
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
      <div className="hidden shrink-0 md:flex">
        <Menu>
          <MenuButton
            className={
              "relative flex shrink-0 items-center gap-1 border-b-2 border-transparent px-2 text-sm font-medium whitespace-nowrap outline-none data-focus:underline xl:px-3 " +
              (onTools
                ? "bg-highlight text-brand-text font-semibold"
                : "text-muted hover:text-foreground hover:bg-highlight/50")
            }
          >
            Tools
            <ChevronDown size={16} aria-hidden />
            {onTools && <Underline />}
          </MenuButton>
          <MenuItems anchor="bottom start" className={MENU}>
            {tools.map((tool) => (
              <MenuLink key={tool.href} link={tool} />
            ))}
          </MenuItems>
        </Menu>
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
        <MenuItems anchor="bottom start" className={MENU}>
          {tabs.map((tab) => (
            <MenuLink key={tab.href} link={tab} />
          ))}
          <MenuSection className="border-border mt-1 border-t pt-1">
            <MenuHeading className="text-muted px-3 pt-1.5 pb-1 text-xs font-semibold">
              Tools
            </MenuHeading>
            {tools.map((tool) => (
              <MenuLink key={tool.href} link={tool} />
            ))}
          </MenuSection>
        </MenuItems>
      </Menu>
    </nav>
  );
}
