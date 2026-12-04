"use client";

// A tab page filtered to one account or group from the side nav (`/outbox/<id>`): which accounts
// it shows, and the bar under its heading that says so and links back to the whole page.

import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { inScope, resolveScope } from "@/lib/scope";
import { splitScopedPath } from "@/lib/scope-path";
import type { Team } from "@/lib/teams";
import { GroupChip, type Group, type GroupInfo } from "./Groups";
import { TeamEmblem } from "./TeamChip";
import { button } from "./ui";

type ScopeAccount = { id: string; name: string; team: Team; groupId: string | null };

const NONE: never[] = [];

/**
 * What a page filtered to `scopeId` shows (nothing changes without one). `shown` is the page's
 * accounts: the scoped ones out of `all` (bulk included: the pick decides), or `unscoped` (the
 * page's own list, after its bulk switch) when it isn't filtered. Pages hide what the pick makes
 * redundant: the bulk switch and group filters while `scoped`, and Sort By and dragging while
 * `single` (one account).
 */
export function usePageScope<A extends ScopeAccount>({
  scopeId,
  all,
  unscoped,
  groups,
  groupInfo,
}: {
  scopeId: string | undefined;
  /** Every account, once loaded. */
  all: readonly A[] | undefined;
  unscoped: A[];
  groups: readonly Group[] | undefined;
  groupInfo: Map<string, GroupInfo>;
}) {
  const scope = useMemo(
    () => (scopeId && all ? resolveScope(scopeId, all, groups ?? NONE) : null),
    [scopeId, all, groups],
  );
  const shown = useMemo<A[]>(
    () => (scopeId ? (scope ? (all ?? NONE).filter((a) => inScope(scope, a)) : NONE) : unscoped),
    [scopeId, scope, all, unscoped],
  );
  return {
    /** Whether the page is filtered (even before the data loads). */
    scoped: !!scopeId,
    /** Filtered to one account. */
    single: scope?.kind === "account",
    /** Filtered to an id that isn't the owner's (deleted): pages show only the bar. */
    missing: scope?.kind === "missing",
    /** The accounts the page shows. */
    shown,
    /** The bar for under the page heading (null unless filtered and loaded). */
    bar: scope ? (
      <ScopeBar
        account={scope.kind === "account" ? scope.account : null}
        groupInfo={
          scope.kind === "group"
            ? groupInfo.get(scope.group.id)
            : scope.kind === "account" && scope.account.groupId
              ? groupInfo.get(scope.account.groupId)
              : undefined
        }
        missing={scope.kind === "missing"}
      />
    ) : null,
  };
}

/** "Filtered to" the account (with its group) or the group, and Show All. */
function ScopeBar({
  account,
  groupInfo,
  missing,
}: {
  account: ScopeAccount | null;
  groupInfo: GroupInfo | undefined;
  missing: boolean;
}) {
  const base = splitScopedPath(usePathname()).base ?? "/accounts";
  return (
    <div
      role="status"
      className="border-border bg-surface flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-2.5"
    >
      {missing ? (
        <p className="text-sm">This account or group isn&apos;t here any more.</p>
      ) : (
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Filtered to</span>
          {account && (
            <span className="flex min-w-0 items-center gap-1.5 font-semibold">
              <TeamEmblem team={account.team} size={18} labelled />
              <span className="truncate">{account.name}</span>
            </span>
          )}
          {groupInfo && <GroupChip info={groupInfo} />}
        </p>
      )}
      <Link href={base} className={`${button.cancel} ml-auto`}>
        <X size={16} aria-hidden />
        Show All
      </Link>
    </div>
  );
}
