import { describe, expect, it } from "vitest";
import { inScope, resolveScope } from "./scope";
import { isScopeId, scopedHref, splitScopedPath, tabHref } from "./scope-path";

const ASH = "64b7f0c2a1b2c3d4e5f60718";
const PAGE = "64b7f0c2a1b2c3d4e5f60799";
const RAID = "64b7f0c2a1b2c3d4e5f60799";

describe("scoped paths", () => {
  it("recognises ids", () => {
    expect(isScopeId(ASH)).toBe(true);
    expect(isScopeId("fire")).toBe(false);
    expect(isScopeId(`${ASH}0`)).toBe(false);
  });

  it("splits a tab path into its page and id", () => {
    expect(splitScopedPath("/outbox")).toEqual({ base: "/outbox", id: null });
    expect(splitScopedPath(`/outbox/${ASH}`)).toEqual({ base: "/outbox", id: ASH });
    expect(splitScopedPath(`/battle/${ASH}`)).toEqual({ base: "/battle", id: ASH });
    expect(splitScopedPath("/battle/fire")).toEqual({ base: "/battle/fire", id: null });
    expect(splitScopedPath(`/battle/Fire/${ASH}`)).toEqual({ base: "/battle/fire", id: ASH });
    expect(splitScopedPath("/outbox/nope")).toEqual({ base: "/outbox", id: null });
    expect(splitScopedPath("/outbox/bulk")).toEqual({ base: "/outbox/bulk", id: null });
    expect(splitScopedPath(`/outbox/bulk/${ASH}`)).toEqual({ base: "/outbox/bulk", id: ASH });
    expect(splitScopedPath(`/wishlist/pages/${PAGE}`)).toEqual({
      base: `/wishlist/pages/${PAGE}`,
      id: null,
    });
    expect(splitScopedPath(`/wishlist/pages/${PAGE}/${ASH}`)).toEqual({
      base: `/wishlist/pages/${PAGE}`,
      id: ASH,
    });
    expect(splitScopedPath("/tools/risingstar")).toEqual({ base: "/tools/risingstar", id: null });
    expect(splitScopedPath(`/tools/risingstar/${ASH}`)).toEqual({
      base: "/tools/risingstar",
      id: ASH,
    });
    expect(splitScopedPath("/tools")).toEqual({ base: null, id: null });
    expect(splitScopedPath(`/tools/${ASH}`)).toEqual({ base: null, id: null });
    expect(splitScopedPath("/settings")).toEqual({ base: null, id: null });
    expect(splitScopedPath("/")).toEqual({ base: null, id: null });
  });

  it("links side nav items to this page filtered, or back to all when picked again", () => {
    expect(scopedHref("/lucky", ASH)).toBe(`/lucky/${ASH}`);
    expect(scopedHref(`/lucky/${RAID}`, ASH)).toBe(`/lucky/${ASH}`);
    expect(scopedHref(`/lucky/${ASH}`, ASH)).toBe("/lucky");
    expect(scopedHref("/battle/generic", ASH)).toBe(`/battle/generic/${ASH}`);
    expect(scopedHref("/outbox/bulk", ASH)).toBe(`/outbox/bulk/${ASH}`);
    expect(scopedHref(`/outbox/bulk/${ASH}`, ASH)).toBe("/outbox/bulk");
    expect(scopedHref(`/wishlist/pages/${PAGE}`, ASH)).toBe(`/wishlist/pages/${PAGE}/${ASH}`);
    expect(scopedHref(`/wishlist/pages/${PAGE}/${ASH}`, ASH)).toBe(`/wishlist/pages/${PAGE}`);
    expect(scopedHref("/tools/risingstar", ASH)).toBe(`/tools/risingstar/${ASH}`);
    expect(scopedHref(`/tools/risingstar/${ASH}`, ASH)).toBe("/tools/risingstar");
    expect(scopedHref("/tools", ASH)).toBe(`/accounts/${ASH}`);
    expect(scopedHref("/settings", ASH)).toBe(`/accounts/${ASH}`);
  });

  it("keeps the filter on the top tabs", () => {
    expect(tabHref("/lucky", `/outbox/${ASH}`)).toBe(`/lucky/${ASH}`);
    expect(tabHref("/battle", `/battle/fire/${ASH}`)).toBe(`/battle/${ASH}`);
    expect(tabHref("/outbox", `/outbox/bulk/${ASH}`)).toBe(`/outbox/${ASH}`);
    expect(tabHref("/wishlist", `/wishlist/pages/${PAGE}/${ASH}`)).toBe(`/wishlist/${ASH}`);
    expect(tabHref("/tools/risingstar", `/lucky/${ASH}`)).toBe(`/tools/risingstar/${ASH}`);
    expect(tabHref("/lucky", `/tools/risingstar/${ASH}`)).toBe(`/lucky/${ASH}`);
    expect(tabHref("/lucky", "/outbox")).toBe("/lucky");
    expect(tabHref("/lucky", "/settings")).toBe("/lucky");
  });
});

describe("scope", () => {
  const accounts = [
    { id: ASH, groupId: RAID },
    { id: "b", groupId: RAID },
    { id: "c", groupId: null },
  ];
  const groups = [{ id: RAID }];

  it("finds the account or group", () => {
    expect(resolveScope(ASH, accounts, groups)).toEqual({ kind: "account", account: accounts[0] });
    expect(resolveScope(RAID, accounts, groups)).toEqual({ kind: "group", group: groups[0] });
    expect(resolveScope("gone", accounts, groups)).toEqual({ kind: "missing" });
  });

  it("shows the account, or the group's accounts", () => {
    const ids = (id: string) =>
      accounts.filter((a) => inScope(resolveScope(id, accounts, groups), a)).map((a) => a.id);
    expect(ids(ASH)).toEqual([ASH]);
    expect(ids(RAID)).toEqual([ASH, "b"]);
    expect(ids("gone")).toEqual([]);
  });
});
