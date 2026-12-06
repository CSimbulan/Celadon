// A search box that collects chips: accounts, groups, teams, tags (or a page's own items, such as
// medals) and bits of text. Pages with Pokémon (Outbox, Battle Parties, Wishlist) and pages of
// just accounts (General, Lucky Chart, Unown, Medals) use it. What's still being typed counts as
// one more text chip.
//
// Two ways to combine chips:
// - `matchesChips` (the Outbox and the account pages): every chip widens the search. Ash, Lucky and "eevee" find all of
//   Ash's Pokémon, every lucky one and every Eevee.
// - `matchesAccount` + `matchesPokemon` (pages laid out as accounts against Pokémon): account,
//   group and team chips pick the accounts, tag, item and text chips pick the Pokémon (or the
//   medals), and a Pokémon
//   shows only when both agree. Ash and "mewtwo" find Ash's Mewtwo. Within each side chips widen.
//
// A text chip can combine parts: "," is or, "&" is and, read left to right with neither first
// ("ash, misty & lucky" is (ash or misty) and lucky); brackets group ("ash, (misty & lucky)").
// Each part is plain text.

export type ChipKind = "account" | "group" | "team" | "tag" | "item" | "text";

export type SearchChip = {
  kind: ChipKind;
  /** The account's, group's or item's id, the team, the tag, or the folded text. */
  id: string;
  label: string;
  /** Shown after the label in the suggestions only (an account's group). */
  detail?: string;
  /** What the suggestions call an item chip ("Medal"). */
  kindLabel?: string;
};

/** Lower case without accents, so "pokemon" finds "Pokémon". */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const chipKey = (c: SearchChip) => `${c.kind}:${c.id}`;

export const sameChip = (a: SearchChip | null, b: SearchChip | null) =>
  !!a && !!b && chipKey(a) === chipKey(b);

export function textChip(text: string): SearchChip {
  const label = text.trim().replace(/\s+/g, " ");
  return { kind: "text", id: fold(label), label };
}

/** A parsed text chip: one part, or two joined by or / and. */
export type Expr = { term: string } | { op: "and" | "or"; left: Expr; right: Expr };

/** Whether the text uses , & or brackets (and so is one combined chip). */
export const isExpression = (text: string) => /[(),&]/.test(text);

/** Longest search text read (longer text is cut), and deepest brackets (deeper "(" are ignored). */
export const EXPR_LIMITS = { length: 1000, depth: 20 } as const;

/**
 * Reads "a, b & (c, d)" left to right. Forgiving, since it runs on every keystroke: empty parts
 * ("a &", "a,,b") are skipped, an unclosed bracket closes at the end and a stray ")" is ignored.
 * Null when no part is left. EXPR_LIMITS keep pasted junk from running out of stack.
 */
export function parseExpr(text: string): Expr | null {
  const tokens = text
    .slice(0, EXPR_LIMITS.length)
    .split(/([(),&])/)
    .filter((t) => t !== "");
  function sequence(i: number, depth: number): [Expr | null, number] {
    let result: Expr | null = null;
    let op: "and" | "or" = "or";
    while (i < tokens.length) {
      const token = tokens[i]!;
      if (token === ")") {
        if (depth > 0) return [result, i + 1];
        i++;
        continue;
      }
      if (token === "," || token === "&") {
        op = token === "," ? "or" : "and";
        i++;
        continue;
      }
      let operand: Expr | null;
      if (token === "(" && depth >= EXPR_LIMITS.depth) {
        i++;
        continue;
      }
      if (token === "(") {
        [operand, i] = sequence(i + 1, depth + 1);
      } else {
        const term = fold(token.trim());
        operand = term ? { term } : null;
        i++;
      }
      if (operand) result = result ? { op, left: result, right: operand } : operand;
    }
    return [result, i];
  }
  return sequence(0, 0)[0];
}

export function evalExpr(expr: Expr, matches: (term: string) => boolean): boolean {
  if ("term" in expr) return matches(expr.term);
  return expr.op === "and"
    ? evalExpr(expr.left, matches) && evalExpr(expr.right, matches)
    : evalExpr(expr.left, matches) || evalExpr(expr.right, matches);
}

/** How many accounts, groups, teams and tags to suggest at once. */
export const SUGGESTION_LIMIT = 8;

/**
 * What to offer for the text typed so far: the accounts, groups, teams and tags whose names contain it
 * (those starting with it first), then the text itself. Combined text (with , & or brackets) only
 * offers itself. Nothing while the box is empty, and never a chip that's already picked.
 */
export function suggest(
  typed: string,
  options: SearchChip[],
  picked: SearchChip[],
  limit = SUGGESTION_LIMIT,
): SearchChip[] {
  const q = fold(typed.trim());
  if (!q) return [];
  const taken = new Set(picked.map(chipKey));
  const text = textChip(typed);
  if (isExpression(typed)) return parseExpr(typed) && !taken.has(chipKey(text)) ? [text] : [];
  const starts = (c: SearchChip) => (fold(c.label).startsWith(q) ? 0 : 1);
  const hits = options
    .filter((o) => !taken.has(chipKey(o)) && fold(o.label).includes(q))
    .sort((a, b) => starts(a) - starts(b))
    .slice(0, limit);
  return taken.has(chipKey(text)) ? hits : [...hits, text];
}

/** What a chip search looks at in one item. */
export type ChipTarget = {
  accountId: string;
  groupId?: string | null;
  team?: string;
  /** Text that each part of a text chip can match part of (name, note, account, team…). */
  text: string[];
  /** The dex number, which a text chip matches whole ("25" or "#25"). */
  dex?: number | null;
  /** Whether it has the tag, or is the item, a tag or item chip names. */
  hasTag: (tag: string) => boolean;
};

/** Account, group and team chips pick accounts; tag, item and text chips pick Pokémon (or items). */
export const isAccountChip = (c: SearchChip) =>
  c.kind === "account" || c.kind === "group" || c.kind === "team";

function chipMatcher(target: ChipTarget) {
  const folded = target.text.map(fold);
  const dex = target.dex == null ? null : String(target.dex);
  const termMatches = (term: string) =>
    folded.some((t) => t.includes(term)) || dex === term.replace(/^#/, "");
  const textMatches = (expr: Expr | null) => !!expr && evalExpr(expr, termMatches);
  return {
    textMatches,
    chip: (c: SearchChip) =>
      c.kind === "account"
        ? c.id === target.accountId
        : c.kind === "group"
          ? c.id === target.groupId
          : c.kind === "team"
            ? c.id === target.team
            : c.kind === "tag" || c.kind === "item"
              ? target.hasTag(c.id)
              : textMatches(parseExpr(c.label)),
  };
}

/** Whether any chip (or the text still being typed) matches. No chips and no text match all. */
export function matchesChips(target: ChipTarget, chips: SearchChip[], typed = ""): boolean {
  const live = parseExpr(typed);
  if (chips.length === 0 && !live) return true;
  const match = chipMatcher(target);
  return match.textMatches(live) || chips.some(match.chip);
}

/** Whether any account, group or team chip matches the account (true when there are none). */
export function matchesAccount(
  target: Pick<ChipTarget, "accountId" | "groupId" | "team">,
  chips: SearchChip[],
): boolean {
  const picked = chips.filter(isAccountChip);
  if (picked.length === 0) return true;
  const match = chipMatcher({ ...target, text: [], hasTag: () => false });
  return picked.some(match.chip);
}

/** Whether there's a tag or text chip, or text being typed, to pick Pokémon by. */
export const searchesPokemon = (chips: SearchChip[], typed = "") =>
  chips.some((c) => !isAccountChip(c)) || parseExpr(typed) !== null;

/** Whether any tag or text chip (or the typed text) matches the Pokémon (true when none). */
export function matchesPokemon(target: ChipTarget, chips: SearchChip[], typed = ""): boolean {
  const picked = chips.filter((c) => !isAccountChip(c));
  const live = parseExpr(typed);
  if (picked.length === 0 && !live) return true;
  const match = chipMatcher(target);
  return match.textMatches(live) || picked.some(match.chip);
}
