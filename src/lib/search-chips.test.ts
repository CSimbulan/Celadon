import { describe, expect, it } from "vitest";
import {
  evalExpr,
  isAccountChip,
  matchesAccount,
  matchesChips,
  matchesPokemon,
  EXPR_LIMITS,
  parseExpr,
  searchesPokemon,
  suggest,
  textChip,
  type ChipTarget,
  type SearchChip,
} from "./search-chips";

const ash: SearchChip = { kind: "account", id: "a1", label: "Ash" };
const misty: SearchChip = { kind: "account", id: "a2", label: "Misty" };
const lucky: SearchChip = { kind: "tag", id: "lucky", label: "Lucky" };
const shiny: SearchChip = { kind: "tag", id: "shiny", label: "Shiny" };
const raid: SearchChip = { kind: "group", id: "g1", label: "Raid Team" };
const mystic: SearchChip = { kind: "team", id: "MYSTIC", label: "Mystic" };
const valor: SearchChip = { kind: "team", id: "VALOR", label: "Valor" };
const options = [ash, misty, lucky, shiny];

const target = (over: Partial<ChipTarget> & { tags?: string[] } = {}): ChipTarget => ({
  accountId: "a1",
  groupId: "g1",
  team: "MYSTIC",
  text: ["Shiny Mewtwo", "Hundo", "Ash"],
  dex: 150,
  hasTag: (t) => (over.tags ?? ["shiny"]).includes(t),
  ...over,
});

describe("suggest", () => {
  it("offers nothing for an empty box", () => {
    expect(suggest("  ", options, [])).toEqual([]);
  });

  it("offers matching accounts and tags, then the text itself", () => {
    expect(suggest("i", options, [])).toEqual([misty, shiny, textChip("i")]);
    expect(suggest("eevee", options, [])).toEqual([textChip("eevee")]);
  });

  it("puts names that start with the text first, and ignores case and accents", () => {
    expect(suggest("S", options, []).slice(0, 2)).toEqual([shiny, ash]);
    expect(suggest("místy", options, [])[0]).toEqual(misty);
  });

  it("leaves out chips already picked", () => {
    expect(suggest("misty", options, [misty, textChip("Misty")])).toEqual([]);
  });

  it("offers at most the limit, plus the text", () => {
    expect(suggest("s", options, [], 1)).toEqual([shiny, textChip("s")]);
  });

  it("offers groups and teams", () => {
    expect(suggest("raid", [...options, raid], [])).toEqual([raid, textChip("raid")]);
    expect(suggest("myst", [...options, mystic], [])).toEqual([mystic, textChip("myst")]);
  });

  it("offers combined text only as itself, tidied", () => {
    expect(suggest("ash,  misty", options, [])).toEqual([textChip("ash, misty")]);
    expect(textChip(" ash,  misty ").label).toBe("ash, misty");
    expect(suggest("&,", options, [])).toEqual([]);
    expect(suggest("a&b", options, [textChip("a&b")])).toEqual([]);
  });
});

describe("parseExpr", () => {
  // The terms each reading accepts, to compare readings without spelling out trees.
  const reads = (text: string, terms: string[]) =>
    evalExpr(parseExpr(text)!, (t) => terms.includes(t));

  it("reads one part", () => {
    expect(parseExpr(" Mewtwo ")).toEqual({ term: "mewtwo" });
  });

  it("reads , and & left to right, neither first", () => {
    // (a or b) and c
    expect(reads("a,b&c", ["a"])).toBe(false);
    expect(reads("a,b&c", ["a", "c"])).toBe(true);
    // (a and b) or c
    expect(reads("a&b,c", ["c"])).toBe(true);
    expect(reads("a&b,c", ["a"])).toBe(false);
  });

  it("groups with brackets, nested too", () => {
    expect(reads("a,(b&c)", ["a"])).toBe(true);
    expect(reads("a&(b,c)", ["c"])).toBe(false);
    expect(reads("a&(b,(c&d))", ["a", "c", "d"])).toBe(true);
    expect(reads("a&(b,(c&d))", ["a", "c"])).toBe(false);
  });

  it("forgives half-typed text", () => {
    expect(parseExpr("a&")).toEqual({ term: "a" });
    expect(parseExpr("a,,b")).toEqual(parseExpr("a,b"));
    expect(parseExpr("a&(b")).toEqual(parseExpr("a&(b)"));
    expect(parseExpr("a)&b")).toEqual(parseExpr("a&b"));
    expect(parseExpr("a&(")).toEqual({ term: "a" });
    expect(parseExpr(" , & ( ) ")).toBeNull();
  });

  it("copes with pasted junk without running out of stack", () => {
    expect(parseExpr("(".repeat(EXPR_LIMITS.length - 1) + "a")).toEqual({ term: "a" });
    expect(parseExpr("(".repeat(100_000) + "a")).toBeNull();
    const many = Array.from({ length: 50_000 }, (_, i) => `t${i}`).join(",");
    const expr = parseExpr(many)!;
    expect(evalExpr(expr, (t) => t === "t1")).toBe(true);
    // Text past EXPR_LIMITS.length is left out.
    expect(evalExpr(expr, (t) => t === "t49999")).toBe(false);
  });
});

describe("matchesChips", () => {
  it("matches everything without chips or text", () => {
    expect(matchesChips(target(), [])).toBe(true);
  });

  it("matches when any chip matches, whatever its kind", () => {
    expect(matchesChips(target(), [misty])).toBe(false);
    expect(matchesChips(target(), [misty, ash])).toBe(true);
    expect(matchesChips(target(), [lucky])).toBe(false);
    expect(matchesChips(target(), [lucky, shiny])).toBe(true);
    expect(matchesChips(target(), [misty, lucky, textChip("eevee")])).toBe(false);
    expect(matchesChips(target(), [misty, lucky, textChip("mewtwo")])).toBe(true);
    expect(matchesChips(target(), [ash, lucky])).toBe(true);
  });

  it("matches a group chip on the account's group", () => {
    expect(matchesChips(target(), [raid])).toBe(true);
    expect(matchesChips(target({ groupId: null }), [raid])).toBe(false);
    expect(matchesChips(target({ groupId: null }), [raid, ash])).toBe(true);
  });

  it("matches a team chip on the account's team", () => {
    expect(matchesChips(target(), [mystic])).toBe(true);
    expect(matchesChips(target(), [valor])).toBe(false);
    expect(matchesChips(target(), [valor, mystic])).toBe(true);
    expect(matchesChips(target({ team: "NONE" }), [mystic])).toBe(false);
  });

  it("matches combined text chips part by part", () => {
    expect(matchesChips(target(), [textChip("eevee,mewtwo")])).toBe(true);
    expect(matchesChips(target(), [textChip("ash&mewtwo")])).toBe(true);
    expect(matchesChips(target(), [textChip("ash&eevee")])).toBe(false);
    expect(matchesChips(target(), [textChip("eevee&ash,hundo")])).toBe(true);
    expect(matchesChips(target(), [textChip("eevee&(ash,hundo)")])).toBe(false);
    expect(matchesChips(target(), [textChip("#150&shiny")])).toBe(true);
  });

  it("matches text in any field, and the dex number whole", () => {
    expect(matchesChips(target(), [textChip("hundo")])).toBe(true);
    expect(matchesChips(target(), [textChip("ash")])).toBe(true);
    expect(matchesChips(target(), [textChip("#150")])).toBe(true);
    expect(matchesChips(target(), [textChip("15")])).toBe(false);
  });

  it("counts the text still being typed as one more text chip", () => {
    expect(matchesChips(target(), [], "eevee")).toBe(false);
    expect(matchesChips(target(), [textChip("eevee")], "mew")).toBe(true);
    expect(matchesChips(target(), [misty], "mew")).toBe(true);
    expect(matchesChips(target(), [misty], "eevee")).toBe(false);
    expect(matchesChips(target(), [], "ash&eev")).toBe(false);
    expect(matchesChips(target(), [], "ash&")).toBe(true);
    expect(matchesChips(target(), [misty], "(")).toBe(false);
    expect(matchesChips(target(), [], "(")).toBe(true);
  });
});

describe("matchesAccount and matchesPokemon (accounts against Pokémon)", () => {
  it("picks accounts by account, group and team chips only", () => {
    expect(matchesAccount(target(), [])).toBe(true);
    expect(matchesAccount(target(), [lucky, textChip("eevee")])).toBe(true);
    expect(matchesAccount(target(), [misty])).toBe(false);
    expect(matchesAccount(target(), [misty, raid])).toBe(true);
    expect(matchesAccount(target(), [valor, mystic])).toBe(true);
  });

  it("picks Pokémon by tag and text chips only", () => {
    expect(matchesPokemon(target(), [misty])).toBe(true);
    expect(matchesPokemon(target(), [misty, lucky])).toBe(false);
    expect(matchesPokemon(target(), [lucky, textChip("mewtwo")])).toBe(true);
    expect(matchesPokemon(target(), [], "eevee")).toBe(false);
  });

  it("so an account chip and a Pokémon chip narrow each other", () => {
    const shows = (t: ChipTarget, chips: SearchChip[]) =>
      matchesAccount(t, chips) && matchesPokemon(t, chips);
    expect(shows(target(), [ash, textChip("mewtwo")])).toBe(true);
    expect(shows(target(), [misty, textChip("mewtwo")])).toBe(false);
    expect(shows(target(), [ash, textChip("eevee")])).toBe(false);
  });

  it("knows when the Pokémon are being searched", () => {
    expect(searchesPokemon([ash, raid, mystic])).toBe(false);
    expect(searchesPokemon([ash, lucky])).toBe(true);
    expect(searchesPokemon([], "mew")).toBe(true);
    expect(searchesPokemon([], " & ")).toBe(false);
  });
});

describe("item chips (a page's own things, such as medals)", () => {
  const medal: SearchChip = { kind: "item", id: "jogger", label: "Jogger", kindLabel: "Medal" };
  const onMedal = (id: string): ChipTarget => ({
    accountId: "a1",
    text: ["Ash", "Jogger", "Walk 10,000 km"],
    hasTag: (chip) => chip === id,
  });

  it("matches the item it names, like a tag", () => {
    expect(matchesPokemon(onMedal("jogger"), [medal])).toBe(true);
    expect(matchesPokemon(onMedal("collector"), [medal])).toBe(false);
    expect(matchesChips(onMedal("jogger"), [medal])).toBe(true);
  });

  it("picks items, not accounts", () => {
    expect(isAccountChip(medal)).toBe(false);
    expect(matchesAccount(onMedal("collector"), [medal])).toBe(true);
    expect(searchesPokemon([medal])).toBe(true);
  });

  it("is suggested by its name", () => {
    expect(suggest("jog", [medal], [])).toEqual([medal, textChip("jog")]);
  });
});
