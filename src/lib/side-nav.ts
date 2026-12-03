// The side nav's state on this device (kept in localStorage): whether it's shown beside the page,
// and whether each section is expanded. The root layout's inline script marks anything closed on
// <html> (data-side-nav-open / -groups / -accounts / -bulk = "closed") before the first paint,
// and globals.css hides it, so a hidden nav or a collapsed section doesn't flash open on every
// page. Bulk Accounts starts collapsed (its list is rendered hidden until saved state opens it).

export const SIDE_NAV_KEY = "celadon.sideNav";

export const SIDE_NAV_FLAGS = ["open", "groups", "accounts", "bulk"] as const;
export type SideNavFlag = (typeof SIDE_NAV_FLAGS)[number];
export type SideNavState = Record<SideNavFlag, boolean>;

export const SIDE_NAV_DEFAULTS: SideNavState = {
  open: true,
  groups: true,
  accounts: true,
  bulk: false,
};

/** The attribute on <html> that marks `flag` as closed. */
export const sideNavAttribute = (flag: SideNavFlag) => `data-side-nav-${flag}`;

/** The saved state, falling back to the defaults for anything missing or malformed. */
export function parseSideNav(value: string | null | undefined): SideNavState {
  try {
    const saved: unknown = value ? JSON.parse(value) : null;
    if (!saved || typeof saved !== "object") return SIDE_NAV_DEFAULTS;
    const flag = (key: SideNavFlag) => {
      const v = (saved as Record<string, unknown>)[key];
      return typeof v === "boolean" ? v : SIDE_NAV_DEFAULTS[key];
    };
    return Object.fromEntries(SIDE_NAV_FLAGS.map((f) => [f, flag(f)])) as SideNavState;
  } catch {
    return SIDE_NAV_DEFAULTS;
  }
}

/** Marks what's closed on <html> (and clears what's open), for the CSS in globals.css. */
export function applySideNav(state: SideNavState, root: Element) {
  for (const flag of SIDE_NAV_FLAGS) {
    if (state[flag]) root.removeAttribute(sideNavAttribute(flag));
    else root.setAttribute(sideNavAttribute(flag), "closed");
  }
}

/** Runs in <head> before anything is painted: marks what's closed in the saved state. */
export const SIDE_NAV_SCRIPT =
  `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(SIDE_NAV_KEY)})||"{}");` +
  `${JSON.stringify(SIDE_NAV_FLAGS)}.forEach(function(f){if(s&&s[f]===false)` +
  `document.documentElement.setAttribute("data-side-nav-"+f,"closed")})}catch(e){}})()`;
