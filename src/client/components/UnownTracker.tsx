"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { StickyNote } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import type { UnownFieldsFragment, UnownQuery as UnownData } from "@/gql/graphql";
import {
  hasLetter,
  missingCount,
  sortLetters,
  UNOWN_LETTERS,
  UNOWN_VARIANTS,
  VARIANT_LABELS,
  type UnownVariant,
  type UnownView,
} from "@/lib/unown";
import { SetUnownMutation, UnownQuery } from "../operations";
import { unownHelp, unownLetterHelp } from "../help/unown";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { Dialog } from "./Dialog";
import { NotesDialog } from "./Notes";
import { NotesName } from "./NotesName";
import { TeamEmblem } from "./TeamChip";
import { groupStripStyle, nameWithGroup, useGroupInfo } from "./Groups";
import { useAccountsOnlySearch } from "./AccountSearch";
import { GroupedRows, TableDragContext, useTableDrag } from "./DraggableRows";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { Alert, button } from "./ui";

type Account = UnownData["me"]["accounts"][number];

const VIEWS: { value: UnownView; label: string }[] = [
  { value: "any", label: "Any" },
  ...UNOWN_VARIANTS.map((v) => ({ value: v, label: VARIANT_LABELS[v] })),
];

/** The kinds an account has a letter in: ["Normal", "Shiny"]. */
const kindsOf = (marks: UnownFieldsFragment, letter: string) =>
  UNOWN_VARIANTS.filter((v) => marks[v].includes(letter)).map((v) => VARIANT_LABELS[v]);

const NONE: never[] = [];

/** How many letters an account has in any kind. */
const lettersCaught = (account: Account) =>
  UNOWN_LETTERS.length - missingCount(account.unown, "any");

/**
 * The Unown tracker: which of the 28 letters each account has, kept apart for normal, shiny,
 * lucky, XXL and XXS. The view picks one kind (tapping a letter marks or unmarks it) or Any (a
 * letter counts if the account has any kind; tapping opens all five).
 * With `scopeId` (/unown/<id>, from the side nav) it shows only that account or group.
 */
export function UnownTracker({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(UnownQuery);
  const [setUnown] = useMutation(SetUnownMutation);
  const [view, setView] = useState<UnownView>("any");
  const [problem, setProblem] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState<{ accountId: string; letter: string } | null>(null);

  const me = data?.me;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("unown", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const { sorted, sort, sortBy } = usePageSort(pageScope.shown, {
    page: "unown",
    ownLabel: "Unown Order",
    ownByDefault: false,
    extraLabel: "Letters Caught",
    extraOf: lettersCaught,
    groupInfo,
  });
  const search = useAccountsOnlySearch({
    accounts: pageScope.shown,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    placeholder: "Account, group, team, friend code or referral code",
  });
  const drag = useTableDrag(sorted.filter(search.matches), {
    disabled: search.filtering || pageScope.single,
    groups: groupInfo,
    tab: "UNOWN",
    ownOrder: sort.key === "own",
    onUseOwnOrder: () => sortBy.onChange({ key: "own", dir: "asc" }),
    onProblem: setProblem,
  });
  const accounts = drag.settled;
  const infoOf = (a: { groupId: string | null }) =>
    a.groupId ? groupInfo.get(a.groupId) : undefined;
  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0];
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;
  const openAccount = open && accounts.find((a) => a.id === open.accountId);
  const viewLabel = VIEWS.find((v) => v.value === view)!.label;

  function mark(account: Account, letter: string, variant: UnownVariant, has: boolean) {
    const marks = account.unown;
    const next = {
      ...marks,
      [variant]: sortLetters(
        has ? [...marks[variant], letter] : marks[variant].filter((l) => l !== letter),
      ),
    };
    setProblem(null);
    setUnown({
      variables: {
        accountId: account.id,
        letter,
        variant: variant.toUpperCase() as Uppercase<UnownVariant>,
        has,
      },
      optimisticResponse: {
        setUnown: { __typename: "GoAccount", id: account.id, unown: next },
      },
    }).catch((err: Error) =>
      setProblem(`Couldn't save ${account.name}'s ${letter}: ${err.message}`),
    );
  }

  function tap(account: Account, letter: string) {
    if (view === "any") setOpen({ accountId: account.id, letter });
    else mark(account, letter, view, !hasLetter(account.unown, view, letter));
  }

  const letterButton = (account: Account, letter: string, className: string) => {
    const has = hasLetter(account.unown, view, letter);
    const kinds = kindsOf(account.unown, letter);
    return (
      <button
        type="button"
        aria-label={`Unown ${letter} for ${account.name}`}
        aria-pressed={view === "any" ? undefined : has}
        aria-haspopup={view === "any" ? "dialog" : undefined}
        title={
          kinds.length
            ? `${account.name} has ${letter}: ${kinds.join(", ")}`
            : `${account.name} is missing ${letter}`
        }
        onClick={() => tap(account, letter)}
        className={
          `${className} rounded-lg border font-semibold transition-colors ` +
          (has
            ? "border-gold bg-gold text-on-gold"
            : "border-border text-muted hover:border-gold hover:text-gold-text")
        }
      >
        {letter}
      </button>
    );
  };

  const notesButton = (account: Account) => {
    const count = account.notes.filter((n) => n.tab === "UNOWN" && !n.done).length;
    return (
      <button
        type="button"
        onClick={() => setNotesFor(account.id)}
        aria-label={`Unown notes for ${account.name}${count ? ` (${count} open)` : ""}`}
        className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
      >
        <StickyNote size={15} aria-hidden />
        {count > 0 && <span className="text-foreground text-xs font-semibold">{count}</span>}
      </button>
    );
  };

  const teamDot = (account: Account) => <TeamEmblem team={account.team} outline="white" />;

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={unownHelp}>
        <h1 className="text-2xl font-bold tracking-tight">Unown</h1>
        <p className="text-muted mt-1 text-sm">
          {view === "any"
            ? "A letter is lit if the account has it in any form. Tap one to mark each kind."
            : `Tap a letter to mark whether the account has ${/^X/.test(viewLabel) ? "an" : "a"} ${viewLabel} one.`}
        </p>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the Unown: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the Unown" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && sorted.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">Unown letters are tracked per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}
          {!pageScope.single && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <SortBy {...sortBy} />
              {!pageScope.scoped && bulk.toggle}
            </div>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Show</legend>
            <div className="flex flex-wrap gap-2">
              {VIEWS.map((v) => {
                const checked = view === v.value;
                return (
                  <label
                    key={v.value}
                    className={
                      "has-focus-visible:outline-foreground cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium has-focus-visible:outline-2 " +
                      (checked
                        ? "border-blue-text/40 bg-celadon-blue text-on-blue"
                        : "border-border text-foreground hover:bg-highlight")
                    }
                  >
                    <input
                      type="radio"
                      name="unown-view"
                      className="sr-only"
                      checked={checked}
                      onChange={() => setView(v.value)}
                    />
                    {v.label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {accounts.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search.
            </p>
          )}

          {/* Wider screens: accounts against letters. */}
          <div
            className={
              "border-border bg-surface relative hidden w-fit max-w-full overflow-x-auto rounded-xl border " +
              (accounts.length ? "md:block" : "")
            }
          >
            <TableDragContext drag={drag}>
              <table className="border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="bg-surface sticky left-0 z-[1]" />
                    {UNOWN_LETTERS.map((l) => (
                      <th key={l} scope="col" className="text-muted w-9 py-2 text-xs font-semibold">
                        {l}
                      </th>
                    ))}
                    <th
                      scope="col"
                      className="text-muted px-3 py-2 text-left text-xs font-semibold"
                    >
                      Missing
                    </th>
                  </tr>
                </thead>
                <GroupedRows
                  drag={drag}
                  colSpan={UNOWN_LETTERS.length + 2}
                  renderRow={(account, row) => (
                    <tr ref={row.setNode} style={row.style} className="border-border border-t">
                      <th
                        scope="row"
                        style={groupStripStyle(infoOf(account))}
                        className={`${row.cellBg} sticky left-0 z-[1] px-3 py-1.5 text-left font-medium whitespace-nowrap`}
                      >
                        <span className="flex items-center gap-2">
                          {row.grip}
                          {teamDot(account)}
                          <span className="flex max-w-44 min-w-0">
                            <NotesName
                              name={account.name}
                              open={
                                account.notes.filter((n) => n.tab === "UNOWN" && !n.done).length
                              }
                              label="Unown"
                              onOpen={() => setNotesFor(account.id)}
                            />
                          </span>
                        </span>
                      </th>
                      {UNOWN_LETTERS.map((l) => (
                        <td key={l} className="px-0.5 py-1.5 text-center">
                          {letterButton(account, l, "size-8 text-sm")}
                        </td>
                      ))}
                      <td className="px-3 tabular-nums">{missingCount(account.unown, view)}</td>
                    </tr>
                  )}
                />
              </table>
            </TableDragContext>
          </div>

          {/* Phones: one account's letters. */}
          {selected && (
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-end gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <label htmlFor="unown-account" className="text-sm font-medium">
                    Account
                  </label>
                  <select
                    id="unown-account"
                    value={selected.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="border-border bg-surface w-full min-w-0 rounded-lg border px-3 py-2.5 text-base"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {nameWithGroup(a.name, infoOf(a))} ({missingCount(a.unown, view)} missing)
                      </option>
                    ))}
                  </select>
                </div>
                {notesButton(selected)}
              </div>
              <div className="border-border bg-surface grid grid-cols-7 gap-1.5 rounded-xl border p-3">
                {UNOWN_LETTERS.map((l) => (
                  <Fragment key={l}>{letterButton(selected, l, "h-11 text-base")}</Fragment>
                ))}
              </div>
            </div>
          )}

          <p className={accounts.length ? "text-sm" : "hidden"} role="status">
            {view === "any" ? "Missing in any form" : `Missing ${viewLabel}`}:{" "}
            {accounts.map((a, i) => (
              <span key={a.id}>
                {i > 0 && ", "}
                {a.name} <span className="font-semibold">{missingCount(a.unown, view)}</span>
              </span>
            ))}
          </p>
        </>
      ) : null}

      <Dialog
        open={!!openAccount}
        onClose={() => setOpen(null)}
        title={openAccount && open ? `${openAccount.name} · Unown ${open.letter}` : ""}
        help={unownLetterHelp}
        actions={
          <button type="button" className={button.cancel} onClick={() => setOpen(null)}>
            Exit
          </button>
        }
      >
        {openAccount && open && (
          <div className="flex flex-col gap-2">
            <p className="text-muted text-sm">Mark each kind this account has. Saves as you go.</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kinds">
              {UNOWN_VARIANTS.map((v) => {
                const has = openAccount.unown[v].includes(open.letter);
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={has}
                    onClick={() => mark(openAccount, open.letter, v, !has)}
                    className={
                      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
                      (has
                        ? "border-gold bg-gold text-on-gold"
                        : "border-border text-muted hover:text-foreground")
                    }
                  >
                    {VARIANT_LABELS[v]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Dialog>
      <NotesDialog account={notesAccount} tab="UNOWN" onClose={() => setNotesFor(null)} />
    </div>
  );
}
