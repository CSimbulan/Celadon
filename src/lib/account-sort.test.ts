import { describe, expect, it } from "vitest";
import { parseSort, serializeSort, sortAccounts } from "./account-sort";

const account = (name: string, position: string, extra: object = {}) => ({
  name,
  position,
  team: "NONE" as const,
  level: 1,
  raidPasses: 0,
  remoteRaidPasses: 0,
  maxParticles: 0,
  ...extra,
});

const accounts = [
  account("misty", "a2", { team: "MYSTIC", level: 40, raidPasses: 3 }),
  account("Ash", "a0", { team: "VALOR", level: 50, raidPasses: 3 }),
  account("Brock 10", "a1", { team: "INSTINCT", level: 12 }),
  account("Brock 9", "a3", { level: 12 }),
];
const names = (list: { name: string }[]) => list.map((a) => a.name);

describe("sortAccounts", () => {
  it("keeps the owner's order", () => {
    expect(names(sortAccounts(accounts, { key: "custom", dir: "asc" }))).toEqual([
      "Ash",
      "Brock 10",
      "misty",
      "Brock 9",
    ]);
  });

  it("sorts names ignoring case, with numbers in number order", () => {
    expect(names(sortAccounts(accounts, { key: "name", dir: "asc" }))).toEqual([
      "Ash",
      "Brock 9",
      "Brock 10",
      "misty",
    ]);
  });

  it("sorts teams Mystic, Valor, Instinct, then none", () => {
    expect(names(sortAccounts(accounts, { key: "team", dir: "asc" }))).toEqual([
      "misty",
      "Ash",
      "Brock 10",
      "Brock 9",
    ]);
  });

  it("sorts numbers either way, ties in the owner's order", () => {
    expect(names(sortAccounts(accounts, { key: "level", dir: "desc" }))).toEqual([
      "Ash",
      "misty",
      "Brock 10",
      "Brock 9",
    ]);
    expect(names(sortAccounts(accounts, { key: "raidPasses", dir: "desc" }))).toEqual([
      "Ash",
      "misty",
      "Brock 10",
      "Brock 9",
    ]);
  });
});

describe("saved sorts", () => {
  it("round-trip, and fall back to the owner's order when unreadable", () => {
    expect(parseSort(serializeSort({ key: "level", dir: "desc" }))).toEqual({
      key: "level",
      dir: "desc",
    });
    for (const bad of [null, "", "level", "password:asc", "level:up", 3]) {
      expect(parseSort(bad)).toEqual({ key: "custom", dir: "asc" });
    }
  });
});
