// The side nav filters the page you're on to one account or group, at `/<tab>/<id>`
// (`/outbox/<id>`, `/outbox/bulk/<id>`, `/battle/<id>`, `/battle/fire/<id>`,
// `/wishlist/pages/<page id>/<id>`, `/tools/risingstar/<id>`). These helpers read and build those paths;
// what the id picks is in scope.ts.

import { partyTypeFromSlug } from "./battle";
import { DASHBOARD_TABS } from "./tabs";
import { TOOLS, TOOLS_HREF } from "./tools";

/** Off the tabs (Settings…), side nav items go to Accounts. */
export const SCOPE_FALLBACK_BASE = "/accounts";

/** Whether `value` looks like an account or group id (a MongoDB ObjectId: 24 hex digits). */
export const isScopeId = (value: string) => /^[0-9a-f]{24}$/i.test(value);

/**
 * The tab page a path is on, and the account or group id it's filtered to:
 * `/outbox/<id>` → `{ base: "/outbox", id }`, `/battle/fire` → `{ base: "/battle/fire" }`.
 * `base` is null off the tabs.
 */
export function splitScopedPath(pathname: string): { base: string | null; id: string | null } {
  const parts = pathname.split("/").filter(Boolean);
  // Each tool is a page of its own: /tools/risingstar, filtered as /tools/risingstar/<id>. The
  // /tools page has no accounts, so it can't be filtered.
  if (`/${parts[0] ?? ""}` === TOOLS_HREF) {
    const tool = TOOLS.find((t) => t.href === `${TOOLS_HREF}/${parts[1] ?? ""}`);
    if (!tool) return { base: null, id: null };
    return { base: tool.href, id: parts.length === 3 && isScopeId(parts[2]!) ? parts[2]! : null };
  }
  const tab = DASHBOARD_TABS.find((t) => t.ready && t.href === `/${parts[0] ?? ""}`);
  if (!tab) return { base: null, id: null };
  let rest = parts.slice(1);
  let base: string = tab.href;
  // Battle type pages are a tab of their own: /battle/fire, filtered as /battle/fire/<id>.
  if (tab.href === "/battle" && rest[0] && partyTypeFromSlug(rest[0])) {
    base = `/battle/${rest[0].toLowerCase()}`;
    rest = rest.slice(1);
  }
  // The Outbox's Bulk page likewise: /outbox/bulk, filtered as /outbox/bulk/<id>.
  if (tab.href === "/outbox" && rest[0]?.toLowerCase() === "bulk") {
    base = "/outbox/bulk";
    rest = rest.slice(1);
  }
  // The owner's Wishlist pages too: /wishlist/pages/<page id>, filtered as …/<page id>/<id>.
  if (tab.href === "/wishlist" && rest[0]?.toLowerCase() === "pages" && rest[1]) {
    if (!isScopeId(rest[1])) return { base: null, id: null };
    base = `/wishlist/pages/${rest[1]}`;
    rest = rest.slice(2);
  }
  const id = rest.length === 1 && isScopeId(rest[0]!) ? rest[0]! : null;
  return { base, id };
}

/**
 * Where a side nav item goes from `pathname`: this page filtered to `id`, or the unfiltered page
 * when it's already filtered to `id` (clicking the picked item again clears it). Off the tabs,
 * Accounts filtered to `id`.
 */
export function scopedHref(pathname: string, id: string): string {
  const { base, id: current } = splitScopedPath(pathname);
  if (!base) return `${SCOPE_FALLBACK_BASE}/${id}`;
  return current === id ? base : `${base}/${id}`;
}

/** A top tab's (or a tool's) link from `pathname`: it keeps the account or group the page is filtered to. */
export function tabHref(href: string, pathname: string): string {
  const { id } = splitScopedPath(pathname);
  return id ? `${href}/${id}` : href;
}
