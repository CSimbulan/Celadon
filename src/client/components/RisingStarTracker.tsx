"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import type { RisingStarQuery as RisingStarData } from "@/gql/graphql";
import { bossGroups } from "@/lib/raids";
import { checkOffBossHelp, risingStarHelp } from "../help/tools";
import { RisingStarQuery } from "../operations";
import { useAccountsOnlySearch } from "./AccountSearch";
import { useBulkFilter } from "./BulkToggle";
import { CheckOffDialog, useCheckOffUndo } from "./CheckOffDialog";
import { GroupedRows, TableDragContext, TABLE_NAME_WIDTH, useTableDrag } from "./DraggableRows";
import { groupStripStyle, useGroupInfo } from "./Groups";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import {
  RaidCheck,
  RaidCredit,
  RaidPicture,
  useRaidBosses,
  useSetRaided,
  useSetRaidedForAccounts,
  type RaidBoss,
} from "./RaidBosses";
import { RisingStarAccount } from "./RisingStarAccount";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { CORNER_DIVIDER, HEADER_COLUMN_LINE, HEADER_DIVIDER, useFitHeight } from "./TableBox";
import { TeamEmblem } from "./TeamChip";
import { Alert, button } from "./ui";

type Account = RisingStarData["me"]["accounts"][number];

const NONE: never[] = [];

/**
 * The Rising Star Tracker: a table of accounts against the bosses in raids now, one checkbox
 * each; a boss's name checks it off for many of them at once. With `scopeId` (/tools/risingstar/<id>) it's that group's table, or for one account its
 * own page (RisingStarAccount): the current bosses as cards, and everything it has ever raided.
 */
export function RisingStarTracker({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(RisingStarQuery);
  const raids = useRaidBosses();
  const [problem, setProblem] = useState<string | null>(null);
  const setRaided = useSetRaided(setProblem);
  const setRaidedForAccounts = useSetRaidedForAccounts();
  const [checkingOff, setCheckingOff] = useState<RaidBoss | null>(null);
  const undo = useCheckOffUndo(setProblem);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("risingstar", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });

  // By raid level, hardest first, then the Shadow ones.
  const current = useMemo(
    () => bossGroups(raids.list?.bosses ?? NONE).flatMap((group) => group.bosses),
    [raids.list],
  );
  const keys = useMemo(() => new Set(current.map((c) => c.boss.key)), [current]);
  const raidedNow = useCallback(
    (a: Account) => a.raidedBosses.filter((b) => keys.has(b.key)).length,
    [keys],
  );
  const { sorted, sortBy } = usePageSort(pageScope.shown, {
    page: "risingstar",
    extraLabel: "Raided Bosses",
    extraOf: raidedNow,
    groupInfo,
  });
  const search = useAccountsOnlySearch({
    accounts: pageScope.shown,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    placeholder: "Account, group, team, friend code or referral code",
  });
  // Only for the group boxes: this page has no order of its own, so nothing drags.
  const drag = useTableDrag(sorted.filter(search.matches), {
    disabled: true,
    groups: groupInfo,
    tab: "GENERAL",
    onProblem: setProblem,
  });
  const accounts = drag.settled;
  const infoOf = (a: Account) => (a.groupId ? groupInfo.get(a.groupId) : undefined);

  const single = pageScope.single ? pageScope.shown[0] : undefined;
  const tableBoxRef = useRef<HTMLDivElement>(null);
  const tableHeight = useFitHeight(tableBoxRef, !!me && !single && accounts.length > 0);
  const raidsProblem = raids.error && (
    <Alert tone="error">Couldn&apos;t load the current raid bosses: {raids.error.message}</Alert>
  );
  const credit = <RaidCredit fetchedAt={raids.list?.fetchedAt} checking={raids.checking} />;

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={risingStarHelp}>
        <h1 className="text-2xl font-bold tracking-tight">Rising Star Tracker</h1>
        <p className="text-muted mt-1 text-sm">
          {single
            ? "Raid bosses this account has beaten. Click one to check it off."
            : "Check off the raid bosses each account has beaten. Click a boss to check it off for many accounts, or an account's name for everything it has raided."}
        </p>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load your accounts: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the Rising Star Tracker" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && single ? (
        <>
          {pageScope.bar}
          <RisingStarAccount
            key={single.id}
            account={single}
            current={raids.list?.bosses}
            credit={credit}
            raidsProblem={raidsProblem}
            setRaided={setRaided}
          />
        </>
      ) : me && sorted.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">Raid bosses are tracked per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <SortBy {...sortBy} />
            {!pageScope.scoped && bulk.toggle}
          </div>
          {raidsProblem}
          {raids.loading && !raids.list && <Loading label="Loading the raid bosses" />}

          {accounts.length === 0 ? (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search.
            </p>
          ) : (
            // Scrolls both ways inside a box that ends on screen, so the header row, the account
            // column and the sideways scrollbar stay in view.
            <div
              ref={tableBoxRef}
              className="border-border bg-surface relative w-fit max-w-full overflow-auto rounded-xl border"
              style={{ maxHeight: tableHeight }}
            >
              <TableDragContext drag={drag}>
                <table className="border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className={`bg-surface sticky top-0 left-0 z-[3] ${CORNER_DIVIDER}`}>
                        <span className="sr-only">Account</span>
                      </th>
                      {current.map(({ boss, tier }, i) => (
                        <th
                          key={boss.key}
                          scope="col"
                          aria-label={`${boss.name}, ${tier}`}
                          className={`bg-surface sticky top-0 z-[2] min-w-20 p-1 align-bottom ${i > 0 ? HEADER_COLUMN_LINE : HEADER_DIVIDER}`}
                        >
                          <button
                            type="button"
                            aria-label={`Check Off ${boss.name}`}
                            aria-haspopup="dialog"
                            title={`Check off ${boss.name} for many accounts`}
                            onClick={() => setCheckingOff(boss)}
                            className="hover:bg-highlight flex w-full flex-col items-center gap-0.5 rounded-md p-1 transition-colors"
                          >
                            <RaidPicture boss={boss} size={36} />
                            <span className="max-w-24 text-center text-xs leading-tight font-semibold text-balance">
                              {boss.name}
                            </span>
                            <span className="text-muted text-center text-[11px] leading-tight font-normal">
                              {tier}
                            </span>
                          </button>
                        </th>
                      ))}
                      <th
                        scope="col"
                        className={`bg-surface text-muted sticky top-0 z-[2] px-3 py-2 text-left align-bottom text-xs font-semibold ${current.length ? HEADER_COLUMN_LINE : HEADER_DIVIDER}`}
                      >
                        Raided
                      </th>
                    </tr>
                  </thead>
                  <GroupedRows
                    drag={drag}
                    colSpan={current.length + 2}
                    renderRow={(account, row) => {
                      const raided = new Set(account.raidedBosses.map((b) => b.key));
                      return (
                        <tr ref={row.setNode} style={row.style} className="border-border border-t">
                          <th
                            scope="row"
                            style={groupStripStyle(
                              infoOf(account),
                              "left",
                              "inset -1px 0 0 var(--border)",
                            )}
                            className={`${row.cellBg} sticky left-0 z-[1] px-2 py-1.5 text-left font-medium whitespace-nowrap sm:px-3`}
                          >
                            <span className={`flex items-center gap-2 ${TABLE_NAME_WIDTH}`}>
                              <TeamEmblem team={account.team} outline="white" />
                              <Link
                                href={`/tools/risingstar/${account.id}`}
                                title={account.name}
                                className="min-w-0 truncate rounded-sm hover:underline"
                              >
                                {account.name}
                              </Link>
                            </span>
                          </th>
                          {current.map(({ boss }, i) => (
                            <td
                              key={boss.key}
                              className={`px-2 py-1.5 ${i > 0 ? "border-border border-l" : ""}`}
                            >
                              <span className="flex justify-center">
                                <RaidCheck
                                  checked={raided.has(boss.key)}
                                  label={`${boss.name} for ${account.name}`}
                                  onChange={(on) => void setRaided(account, boss, on)}
                                />
                              </span>
                            </td>
                          ))}
                          <td
                            className={`px-3 whitespace-nowrap tabular-nums ${current.length ? "border-border border-l" : ""}`}
                          >
                            {current.length > 0 && (
                              <>
                                <span className="font-semibold">{raidedNow(account)}</span>
                                <span className="text-muted"> of {current.length}</span>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    }}
                  />
                </table>
              </TableDragContext>
            </div>
          )}
          {credit}
        </>
      ) : null}

      {checkingOff && (
        <CheckOffDialog
          page="risingstar"
          name={checkingOff.name}
          accounts={drag.runs.flatMap((run) => run.accounts)}
          statusOf={(a) =>
            a.raidedBosses.some((b) => b.key === checkingOff.key)
              ? { done: true, text: "Already checked" }
              : { done: false }
          }
          help={checkOffBossHelp}
          onConfirm={async (ids) => {
            const changed = await setRaidedForAccounts(ids, checkingOff, true);
            undo.offer({
              name: checkingOff.name,
              count: changed.length,
              undo: () => setRaidedForAccounts(changed, checkingOff, false),
            });
          }}
          onClose={() => setCheckingOff(null)}
        />
      )}
      {undo.bar}
    </div>
  );
}
