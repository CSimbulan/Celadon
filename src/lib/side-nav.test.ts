import { describe, expect, it } from "vitest";
import {
  applySideNav,
  parseSideNav,
  SIDE_NAV_DEFAULTS,
  SIDE_NAV_KEY,
  SIDE_NAV_SCRIPT,
} from "./side-nav";

/** A stand-in for <html>, keeping just its attributes. */
function fakeRoot() {
  const attrs: Record<string, string> = {};
  return {
    attrs,
    setAttribute: (k: string, v: string) => (attrs[k] = v),
    removeAttribute: (k: string) => delete attrs[k],
  };
}

describe("side nav state", () => {
  it("falls back to everything open", () => {
    expect(parseSideNav(null)).toEqual(SIDE_NAV_DEFAULTS);
    expect(parseSideNav("not json")).toEqual(SIDE_NAV_DEFAULTS);
    expect(parseSideNav('{"open":"no"}')).toEqual(SIDE_NAV_DEFAULTS);
  });

  it("keeps what was saved", () => {
    expect(parseSideNav('{"open":false,"groups":false}')).toEqual({
      open: false,
      groups: false,
      accounts: true,
      bulk: false,
    });
    expect(parseSideNav('{"bulk":true}').bulk).toBe(true);
  });

  it("marks closed parts on <html> and clears open ones", () => {
    const root = fakeRoot();
    applySideNav(
      { open: false, groups: true, accounts: false, bulk: true },
      root as unknown as Element,
    );
    expect(root.attrs).toEqual({
      "data-side-nav-open": "closed",
      "data-side-nav-accounts": "closed",
    });
    applySideNav(SIDE_NAV_DEFAULTS, root as unknown as Element);
    expect(root.attrs).toEqual({ "data-side-nav-bulk": "closed" });
  });

  describe("inline script", () => {
    function run(saved: string | null, throws = false) {
      const root = fakeRoot();
      const localStorage = {
        getItem: (key: string) => {
          if (throws) throw new Error("blocked");
          return key === SIDE_NAV_KEY ? saved : null;
        },
      };
      new Function("document", "localStorage", SIDE_NAV_SCRIPT)(
        { documentElement: root },
        localStorage,
      );
      return root.attrs;
    }

    it("marks what's closed", () => {
      expect(run('{"open":false,"groups":true,"accounts":false}')).toEqual({
        "data-side-nav-open": "closed",
        "data-side-nav-accounts": "closed",
      });
    });

    it("leaves everything open when nothing is saved, it's broken, or storage is blocked", () => {
      expect(run(null)).toEqual({});
      expect(run("{oops")).toEqual({});
      expect(run('{"open":false}', true)).toEqual({});
    });
  });
});
