"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Medal as MedalIcon, Pencil, Plus, StickyNote } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import type { MedalFieldsFragment, MedalsQuery as MedalsData } from "@/gql/graphql";
import {
  CATEGORY_LABELS,
  MEDAL_CATEGORIES,
  nextTier,
  progressSchema,
  TIER_INFO,
  tierOf,
} from "@/lib/medals";
import { MedalsQuery, SetMedalProgressMutation } from "../operations";
import { useAccountsOnlySearch, type SearchItem } from "./AccountSearch";
import { EditableCell } from "./EditableCell";
import { formatNumber, MedalDialog } from "./MedalDialog";
import { NotesDialog } from "./Notes";
import { TeamEmblem } from "./TeamChip";
import { GroupChip, groupStripStyle, nameWithGroup, useGroupInfo } from "./Groups";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { Alert, button } from "./ui";

const NONE: never[] = [];

type Account = MedalsData["me"]["accounts"][number];
type Medal = MedalFieldsFragment;

const progressOf = (account: Account, medal: Medal) =>
  account.medalProgress.find((p) => p.medalKey === medal.id)?.progress ?? 0;

/** A small badge for a tier, or a dash below bronze. */
function TierBadge({ targets, progress }: { targets: readonly number[]; progress: number }) {
  const tier = tierOf(targets, progress);
  if (!tier) return <span className="text-muted text-xs">None</span>;
  const info = TIER_INFO[tier];
  return (
    <span
      className="rounded px-1.5 py-px text-[11px] font-semibold uppercase"
      style={{ background: info.background, color: info.text }}
    >
      {info.label}
    </span>
  );
}

/** A thin bar to the next tier, with "1,234 / 10,000" as its label. */
function NextTierBar({ targets, progress }: { targets: readonly number[]; progress: number }) {
  const next = nextTier(targets, progress);
  if (!next) return null;
  const label = `${formatNumber(progress)} of ${formatNumber(next.target)} to ${TIER_INFO[next.tier].label}`;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(next.fraction * 100)}
      title={label}
      className="bg-border/60 block h-1.5 w-full overflow-hidden rounded-full"
    >
      <span
        className="bg-brand-text block h-full rounded-full"
        style={{ width: `${Math.max(next.fraction * 100, 2)}%` }}
      />
    </span>
  );
}

/** "Not Platinum Yet": medals some account hasn't finished. */
const unfinished = (medal: Medal, accounts: Account[]) =>
  accounts.some((a) => tierOf(medal.targets, progressOf(a, medal)) !== "PLATINUM");

/**
 * The Medal tracker: every medal against every account. Each cell is the account's count, typed
 * in place; its tier and a bar to the next tier come from the medal's targets. Phones show one
 * account's medals as a list.
 * With `scopeId` (/medals/<id>, from the side nav) the accounts are that account or group's.
 */
export function MedalsTracker({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(MedalsQuery);
  const [setProgress] = useMutation(SetMedalProgressMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onlyUnfinished, setOnlyUnfinished] = useState(false);
  const [editing, setEditing] = useState<{ medal: Medal | null } | null>(null);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("medals", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const { sorted, sortBy } = usePageSort(pageScope.shown, {
    page: "medals",
    extraLabel: "Platinum Medals",
    extraOf: (a) =>
      (me?.medals ?? []).filter((m) => tierOf(m.targets, progressOf(a, m)) === "PLATINUM").length,
    groupInfo,
  });
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const medals = me?.medals ?? NONE;
  const items = new Map<string, SearchItem>(
    medals.map((m) => [
      m.id,
      { id: m.id, label: m.name, text: [m.name, m.description, CATEGORY_LABELS[m.category]] },
    ]),
  );
  // Like the Wishlist: account, group and team chips pick the accounts, medal and text chips the
  // medals, and an account shows when it's picked or one of its medals matches.
  const search = useAccountsOnlySearch({
    accounts: pageScope.shown,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    placeholder: "Account, group, team, medal or code",
    items: [...items.values()],
    itemLabel: "Medal",
    itemIcon: <MedalIcon size={13} aria-hidden className="text-muted shrink-0" />,
  });
  const medalMatches = (a: Account, m: Medal) => search.matchesItem(a, items.get(m.id)!);
  const accounts = sorted.filter(
    (a) =>
      search.matchesAccount(a) &&
      (!search.searchesItems ||
        search.pickedAccounts.has(a.id) ||
        medals.some((m) => medalMatches(a, m))),
  );
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0];
  const notesAccount = sorted.find((a) => a.id === notesFor) ?? null;
  const shown = medals.filter(
    (m) =>
      accounts.length > 0 &&
      (!search.searchesItems || accounts.some((a) => medalMatches(a, m))) &&
      (!onlyUnfinished || unfinished(m, accounts)),
  );
  const groups = MEDAL_CATEGORIES.map((c) => ({
    category: c,
    medals: shown.filter((m) => m.category === c),
  })).filter((g) => g.medals.length > 0);

  function save(account: Account, medal: Medal, text: string) {
    const progress = Number(text.replace(/[,\s]/g, ""));
    const others = account.medalProgress.filter((p) => p.medalKey !== medal.id);
    setProblem(null);
    setProgress({
      variables: { accountId: account.id, medalKey: medal.id, progress },
      optimisticResponse: {
        setMedalProgress: {
          __typename: "GoAccount",
          id: account.id,
          medalProgress: progress
            ? [
                ...others,
                {
                  __typename: "MedalProgress",
                  id: `${account.id}:${medal.id}`,
                  medalKey: medal.id,
                  progress,
                },
              ]
            : others,
        },
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't save ${account.name}'s ${medal.name}: ${err.message}`),
    );
  }

  const validate = (text: string) => {
    const clean = text.replace(/[,\s]/g, "");
    const parsed = progressSchema.safeParse(clean === "" ? 0 : Number(clean));
    return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Not a number");
  };

  const progressCell = (account: Account, medal: Medal) => {
    const progress = progressOf(account, medal);
    return (
      <div className="flex min-w-28 flex-col gap-1">
        <EditableCell
          label={`${medal.name} for ${account.name}`}
          value={String(progress)}
          numeric
          validate={validate}
          onSave={(text) => save(account, medal, text)}
          display={
            <span className="flex items-center justify-between gap-2">
              <span className="tabular-nums">{formatNumber(progress)}</span>
              <TierBadge targets={medal.targets} progress={progress} />
            </span>
          }
        />
        <NextTierBar targets={medal.targets} progress={progress} />
      </div>
    );
  };

  const medalLabel = (medal: Medal) => (
    <div className="flex items-start gap-1">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{medal.name}</p>
        <p className="text-muted text-xs">{medal.description}</p>
        <p className="text-muted text-xs tabular-nums">
          {medal.targets.map(formatNumber).join(" · ")}
          {medal.defaultTargets && " (changed)"}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Edit ${medal.name}`}
        title={`Edit ${medal.name}`}
        onClick={() => setEditing({ medal })}
        className="text-muted hover:text-foreground grid size-8 shrink-0 place-items-center rounded-md"
      >
        <Pencil size={14} aria-hidden />
      </button>
    </div>
  );

  const notesButton = (account: Account) => {
    const count = account.notes.filter((n) => n.tab === "MEDALS" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Medal notes for ${account.name}${count ? ` (${count} open)` : ""}`}
        className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
      >
        <StickyNote size={15} aria-hidden />
        {count > 0 && <span className="text-foreground text-xs font-semibold">{count}</span>}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Medals</h1>
          <p className="text-muted mt-1 text-sm">
            Type each account&apos;s count from the game; the tier and the way to the next one
            follow.
          </p>
        </div>
        {me && (
          <button type="button" className={button.save} onClick={() => setEditing({ medal: null })}>
            <Plus size={16} aria-hidden />
            Add Medal
          </button>
        )}
      </div>

      {error && <Alert tone="error">Couldn&apos;t load the medals: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading the medals…
        </div>
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && sorted.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">Medal progress is kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to General
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-pressed={onlyUnfinished}
              onClick={() => setOnlyUnfinished((v) => !v)}
              className={
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
                (onlyUnfinished
                  ? "border-blue-text/40 bg-celadon-blue text-on-blue"
                  : "border-border text-foreground hover:bg-highlight")
              }
            >
              Not Platinum Yet
            </button>
            {!pageScope.single && <SortBy {...sortBy} />}
            {!pageScope.scoped && bulk.toggle}
          </div>

          {groups.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          )}

          {/* Wider screens: medals against accounts. */}
          {groups.length > 0 && (
            // Scrolls inside itself so the account names stay in view.
            <div className="border-border bg-surface hidden max-h-[calc(100dvh-14rem)] min-h-80 w-fit max-w-full overflow-auto rounded-xl border md:block">
              <table className="border-collapse text-sm">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="bg-surface text-muted sticky top-0 left-0 z-[3] min-w-56 px-3 py-2 text-left text-xs font-semibold"
                    >
                      Medal
                    </th>
                    {accounts.map((account) => (
                      <th
                        key={account.id}
                        scope="col"
                        style={groupStripStyle(infoOf(account), "top")}
                        className="bg-surface sticky top-0 z-[2] px-2 py-2 text-left"
                      >
                        <span className="flex items-center gap-1.5">
                          <TeamEmblem team={account.team} />
                          <span className="max-w-32 truncate font-medium">{account.name}</span>
                          {notesButton(account)}
                        </span>
                        {infoOf(account) && (
                          <GroupChip info={infoOf(account)!} className="mt-1 max-w-36" />
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groups.map(({ category, medals }) => (
                    <Fragment key={category}>
                      <tr className="border-border border-t">
                        <th
                          colSpan={accounts.length + 1}
                          scope="colgroup"
                          className="bg-highlight/40 text-left"
                        >
                          <span className="sticky left-0 block px-3 py-1.5 text-xs font-semibold tracking-wide uppercase">
                            {CATEGORY_LABELS[category]}
                          </span>
                        </th>
                      </tr>
                      {medals.map((medal) => (
                        <tr key={medal.id} className="border-border border-t align-top">
                          <th
                            scope="row"
                            className="bg-surface sticky left-0 z-[1] px-3 py-2 text-left font-normal"
                          >
                            {medalLabel(medal)}
                          </th>
                          {accounts.map((account) => (
                            <td key={account.id} className="px-2 py-2">
                              {progressCell(account, medal)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Phones: one account's medals. */}
          {selected && (
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-end gap-2">
                <div className="flex flex-1 flex-col gap-1">
                  <label htmlFor="medal-account" className="text-sm font-medium">
                    Account
                  </label>
                  <select
                    id="medal-account"
                    value={selected.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="border-border bg-surface rounded-lg border px-3 py-2.5 text-base"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {nameWithGroup(a.name, infoOf(a))}
                      </option>
                    ))}
                  </select>
                </div>
                {notesButton(selected)}
              </div>
              {groups.map(({ category, medals }) => (
                <section
                  key={category}
                  aria-label={CATEGORY_LABELS[category]}
                  className="border-border bg-surface rounded-xl border"
                >
                  <h2 className="border-border border-b px-3 py-2 text-xs font-semibold tracking-wide uppercase">
                    {CATEGORY_LABELS[category]}
                  </h2>
                  <ul className="divide-border divide-y">
                    {medals.map((medal) => (
                      <li key={medal.id} className="flex flex-col gap-2 px-3 py-2">
                        {medalLabel(medal)}
                        {progressCell(selected, medal)}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      ) : null}

      <MedalDialog
        open={!!editing}
        medal={editing?.medal ?? null}
        onClose={() => setEditing(null)}
      />
      <NotesDialog account={notesAccount} tab="MEDALS" onClose={() => setNotesFor(null)} />
    </div>
  );
}
