"use client";

// The side nav on every signed-in page: the owner's groups, accounts and bulk accounts, in
// sections that collapse (Bulk Accounts only when there are some, collapsed at first). Docked at `lg` and wider (the menu button hides it); a drawer on narrower screens.
// What's open is kept per device in localStorage. Each item filters the page you're on to that
// group or account (`/outbox/<id>`, see src/lib/scope-path.ts); the picked one again clears it.

import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { useQuery } from "@apollo/client/react";
import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { groupsInOrder } from "@/lib/groups";
import type { Team } from "@/lib/teams";
import {
  applySideNav,
  parseSideNav,
  SIDE_NAV_DEFAULTS as DEFAULTS,
  SIDE_NAV_KEY,
  type SideNavFlag,
  type SideNavState,
} from "@/lib/side-nav";
import { scopedHref, splitScopedPath } from "@/lib/scope-path";
import { useMediaQuery } from "../media";
import { SideNavQuery } from "../operations";
import { MainChip } from "./AccountMarks";
import { FavoriteStar, groupBorderVar, useGroupInfo } from "./Groups";
import { LoadingDots } from "./Loading";
import { TeamEmblem } from "./TeamChip";
import { CeladonGradient } from "./ui";

type Stored = SideNavState;

/** The width where the side nav docks beside the page (Tailwind's `lg`). */
const DOCKED = "(min-width: 64rem)";

type SideNavContextValue = Stored & {
  set: (patch: Partial<Stored>) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
};

const SideNavContext = createContext<SideNavContextValue | null>(null);

function useSideNav(): SideNavContextValue {
  const state = useContext(SideNavContext);
  if (!state) throw new Error("useSideNav needs a SideNavProvider");
  return state;
}

/** Holds the side nav's state for the menu button (in the top bar) and the nav itself. */
export function SideNavProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Stored>(DEFAULTS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      // Read after mounting, so the server render and the first browser render match.
      const saved = parseSideNav(localStorage.getItem(SIDE_NAV_KEY));
      applySideNav(saved, document.documentElement);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStored(saved);
    } catch {
      // Private window or blocked storage: keep the defaults.
    }
  }, []);

  // The docked nav sits just under the top bar, whose height changes with the email banner.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-app-header]");
    if (!header) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() =>
      root.style.setProperty("--app-header-height", `${header.offsetHeight}px`),
    );
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // Going to another page closes the drawer.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDrawerOpen(false);
  }, [pathname]);

  const set = useCallback((patch: Partial<Stored>) => {
    setStored((current) => {
      const next = { ...current, ...patch };
      applySideNav(next, document.documentElement);
      try {
        localStorage.setItem(SIDE_NAV_KEY, JSON.stringify(next));
      } catch {
        // Not saved; it still applies until the page is reloaded.
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ ...stored, set, drawerOpen, setDrawerOpen }),
    [stored, set, drawerOpen],
  );
  return <SideNavContext.Provider value={value}>{children}</SideNavContext.Provider>;
}

/** The button at the left of the top bar: hides or shows the docked nav, or opens the drawer. */
export function SideNavButton() {
  const { open, set, drawerOpen, setDrawerOpen } = useSideNav();
  const docked = useMediaQuery(DOCKED);
  const shown = docked ? open : drawerOpen;
  const label = shown ? "Hide Side Menu" : "Show Side Menu";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={shown}
      aria-controls={docked ? "side-nav" : undefined}
      onClick={() => (docked ? set({ open: !open }) : setDrawerOpen(true))}
      className="text-muted hover:text-foreground hover:bg-highlight -ml-1.5 grid size-9 shrink-0 place-items-center rounded-lg"
    >
      <Menu size={20} aria-hidden />
    </button>
  );
}

/**
 * The page with the side nav beside it: docked at `lg` and wider (unless hidden), and a drawer
 * from the left on narrower screens.
 */
export function SideNavLayout({ children }: { children: ReactNode }) {
  const { open, drawerOpen, setDrawerOpen } = useSideNav();
  return (
    <div className="flex w-full flex-1">
      <aside
        id="side-nav"
        aria-label="Groups and Accounts"
        className={
          "border-border bg-surface sticky top-[var(--app-header-height,3.5rem)] h-[calc(100dvh-var(--app-header-height,3.5rem))] w-60 shrink-0 overflow-y-auto border-r " +
          (open ? "hidden lg:block" : "hidden")
        }
      >
        <SideNavContent />
      </aside>
      <Dialog open={drawerOpen} onClose={() => setDrawerOpen(false)} className="relative z-30">
        <div className="fixed inset-0 bg-black/40" aria-hidden />
        <DialogPanel className="border-border bg-surface fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r shadow-xl">
          <div className="border-border flex h-14 shrink-0 items-center justify-between border-b px-4">
            <DialogTitle className="text-base font-semibold">Groups and Accounts</DialogTitle>
            <button
              type="button"
              aria-label="Close Side Menu"
              title="Close Side Menu"
              onClick={() => setDrawerOpen(false)}
              className="text-muted hover:text-foreground hover:bg-highlight -mr-1.5 grid size-9 place-items-center rounded-lg"
            >
              <X size={20} aria-hidden />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <SideNavContent />
          </div>
        </DialogPanel>
      </Dialog>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}

/** One group or account, lit up under the pointer (the list draws the lines, edge to edge). */
const ITEM = "hover:bg-highlight flex min-w-0 items-center gap-2 px-4 py-1.5 transition-colors";
/** The item the page is filtered to: lit up, with a gold bar at its left edge. */
const PICKED = "bg-highlight font-semibold shadow-[inset_3px_0_0_var(--color-gold)]";

/**
 * A side nav item: a link that filters the page you're on to this group or account, or clears
 * the filter when it's already the one picked. Not prefetched: there can be dozens.
 */
function ItemLink({ id, children }: { id: string; children: ReactNode }) {
  const pathname = usePathname();
  const picked = splitScopedPath(pathname).id === id;
  return (
    <li>
      <Link
        href={scopedHref(pathname, id)}
        prefetch={false}
        aria-current={picked ? "page" : undefined}
        title={picked ? "Show All" : undefined}
        className={ITEM + (picked ? ` ${PICKED}` : "")}
      >
        {children}
      </Link>
    </li>
  );
}

/** The sections: Groups, Accounts (General order), then Bulk Accounts if there are any. */
function SideNavContent() {
  const { groups: groupsOpen, accounts: accountsOpen, bulk: bulkOpen, set } = useSideNav();
  const { data, loading, error } = useQuery(SideNavQuery);
  const all = useMemo(() => data?.me?.accounts ?? [], [data]);
  const accounts = useMemo(() => all.filter((a) => !a.bulk), [all]);
  const bulkAccounts = useMemo(() => all.filter((a) => a.bulk), [all]);
  const groups = useMemo(() => groupsInOrder(data?.me?.groups ?? [], all), [data, all]);
  const groupInfo = useGroupInfo(groups, all);

  const status = loading && !data ? <LoadingDots /> : error && !data ? "Couldn't load." : null;

  return (
    <div className="flex flex-col gap-1 py-2">
      <Section
        flag="groups"
        title="Groups"
        count={data ? groups.length : undefined}
        open={groupsOpen}
        onToggle={() => set({ groups: !groupsOpen })}
      >
        {status ? (
          <Status error={!!error}>{status}</Status>
        ) : groups.length === 0 ? (
          <Status>None yet.</Status>
        ) : (
          groups.map((group) => {
            const color = groupInfo.get(group.id)?.color;
            return (
              <ItemLink key={group.id} id={group.id}>
                <span
                  aria-hidden
                  style={groupBorderVar(color)}
                  className={
                    "size-3 shrink-0 rounded-full " +
                    (color ? "bg-[var(--group-color)]" : "border-muted border")
                  }
                />
                <span className="min-w-0 truncate text-sm">{group.name}</span>
                {group.favorite && <FavoriteStar size={12} />}
              </ItemLink>
            );
          })
        )}
      </Section>
      <Section
        flag="accounts"
        title="Accounts"
        count={data ? accounts.length : undefined}
        open={accountsOpen}
        onToggle={() => set({ accounts: !accountsOpen })}
      >
        {status ? (
          <Status error={!!error}>{status}</Status>
        ) : accounts.length === 0 ? (
          <Status>None yet.</Status>
        ) : (
          accounts.map((account) => <AccountItem key={account.id} account={account} />)
        )}
      </Section>
      {!status && bulkAccounts.length > 0 && (
        <Section
          flag="bulk"
          title="Bulk Accounts"
          count={bulkAccounts.length}
          open={bulkOpen}
          onToggle={() => set({ bulk: !bulkOpen })}
        >
          {bulkAccounts.map((account) => (
            <AccountItem key={account.id} account={account} />
          ))}
        </Section>
      )}
    </div>
  );
}

function AccountItem({
  account,
}: {
  account: { id: string; name: string; team: Team; favorite: boolean; main: boolean };
}) {
  return (
    <ItemLink id={account.id}>
      <TeamEmblem team={account.team} size={18} labelled />
      <span className="min-w-0 truncate text-sm">{account.name}</span>
      {account.favorite && <FavoriteStar size={12} />}
      {account.main && <MainChip />}
    </ItemLink>
  );
}

function Section({
  flag,
  title,
  count,
  open,
  onToggle,
  children,
}: {
  flag: SideNavFlag;
  title: string;
  count?: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const listId = useId();
  return (
    <section aria-label={title}>
      <h2 className="px-2 pb-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={onToggle}
          className="text-muted hover:text-foreground hover:bg-highlight flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-semibold"
        >
          <ChevronDown
            size={14}
            aria-hidden
            data-side-nav-chevron={flag}
            className={"shrink-0 transition-transform " + (open ? "" : "-rotate-90")}
          />
          {title}
          {count !== undefined && <span className="ml-auto font-normal">{count}</span>}
        </button>
      </h2>
      {/* The celadon gradient under the heading, edge to edge; it is the list's top line. */}
      <CeladonGradient />
      <ul
        id={listId}
        hidden={!open}
        data-side-nav-list={flag}
        className="border-border divide-border mb-2 divide-y border-b"
      >
        {children}
      </ul>
    </section>
  );
}

function Status({ error = false, children }: { error?: boolean; children: ReactNode }) {
  return (
    <li className={"px-4 py-1.5 text-sm " + (error ? "text-danger-text" : "text-muted")}>
      {children}
    </li>
  );
}
