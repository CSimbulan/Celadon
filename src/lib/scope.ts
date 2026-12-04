// What a filtered page (`/<tab>/<id>`, see scope-path.ts) shows: one account, or every account in
// one group (bulk ones too: the pick decides what shows, not the page's bulk switch).

type ScopeAccount = { id: string; groupId?: string | null };
type ScopeGroup = { id: string };

export type Scope<A extends ScopeAccount, G extends ScopeGroup> =
  | { kind: "account"; account: A }
  | { kind: "group"; group: G }
  /** Not one of the owner's accounts or groups (deleted, or never theirs). */
  | { kind: "missing" };

/** The account or group `id` names. */
export function resolveScope<A extends ScopeAccount, G extends ScopeGroup>(
  id: string,
  accounts: readonly A[],
  groups: readonly G[],
): Scope<A, G> {
  const account = accounts.find((a) => a.id === id);
  if (account) return { kind: "account", account };
  const group = groups.find((g) => g.id === id);
  if (group) return { kind: "group", group };
  return { kind: "missing" };
}

/** Whether the filtered page shows `account`. */
export function inScope(
  scope: Scope<ScopeAccount, ScopeGroup>,
  account: { id: string; groupId?: string | null },
): boolean {
  if (scope.kind === "account") return account.id === scope.account.id;
  if (scope.kind === "group") return account.groupId === scope.group.id;
  return false;
}
