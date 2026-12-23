"use client";

// Checking one thing off for many accounts at once, from its column header: a raid boss on the
// Rising Star Tracker, a medal on the Medals page (CheckOffMedalDialog adds its rank buttons).

import { useState, type ReactNode } from "react";
import { parseUnselected, unselectedKey, withSelected, type CheckOffPage } from "@/lib/check-off";
import type { Team } from "@/lib/teams";
import type { HelpTopic } from "../help/parts";
import { BulkChip } from "./BulkToggle";
import { Dialog } from "./Dialog";
import { TeamEmblem } from "./TeamChip";
import { UndoBar } from "./UndoBar";
import { Alert, button } from "./ui";

const LINK = "text-blue-text font-medium underline hover:decoration-2";

const countAccounts = (n: number) =>
  `${n.toLocaleString("en")} ${n === 1 ? "account" : "accounts"}`;

/**
 * The accounts unselected on this page, remembered on this device. Each click is saved straight
 * away, so they stay unselected next time even if this time is cancelled.
 */
function useUnselected(page: CheckOffPage) {
  // Only read in a dialog a click has opened, so never while rendering on the server.
  const [unselected, setUnselected] = useState(() => {
    try {
      return parseUnselected(localStorage.getItem(unselectedKey(page)));
    } catch {
      return parseUnselected(null); // Private window or blocked storage: none.
    }
  });
  const [before] = useState(unselected);
  const select = (ids: readonly string[], selected: boolean) => {
    const next = withSelected(unselected, ids, selected);
    setUnselected(next);
    try {
      if (next.size > 0) localStorage.setItem(unselectedKey(page), JSON.stringify([...next]));
      else localStorage.removeItem(unselectedKey(page));
    } catch {
      // Not saved; it still applies until the dialog closes.
    }
  };
  return { unselected, before, select };
}

/** What an account has now, at the right of its row; `done` ones can't be picked. */
export type CheckOffStatus = { done: boolean; text?: string };

/**
 * The dialog: every account the page is showing, all selected but the ones unselected before, and
 * a button that checks `name` off for them. It never lists an account the page hides, so those are
 * never changed. Mount it only while it's open.
 */
export function CheckOffDialog<
  A extends { id: string; name: string; team: Team; bulk?: boolean | null },
>({
  page,
  name,
  accounts,
  statusOf,
  ready = true,
  help,
  children,
  onConfirm,
  onClose,
}: {
  page: CheckOffPage;
  name: string;
  /** The accounts the page shows, in its order. */
  accounts: readonly A[];
  statusOf: (account: A) => CheckOffStatus;
  /** False while something above the list still has to be picked. */
  ready?: boolean;
  help: HelpTopic;
  /** What goes above the list. */
  children?: ReactNode;
  /** Saves it for these accounts; rejects if it couldn't. */
  onConfirm: (accountIds: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const { unselected, before, select } = useUnselected(page);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const rows = accounts.map((account) => ({ account, status: statusOf(account) }));
  const open = rows.filter((r) => !r.status.done).map((r) => r.account.id);
  const selected = open.filter((id) => !unselected.has(id));

  async function confirm() {
    setBusy(true);
    setProblem(null);
    try {
      await onConfirm(selected);
      onClose();
    } catch (err) {
      setProblem(`Couldn't check off ${name}: ${(err as Error).message}`);
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Check Off ${name}`}
      help={help}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={button.save}
            onClick={confirm}
            disabled={busy || !ready || selected.length === 0}
          >
            {!ready || selected.length === 0
              ? "Check Off"
              : `Check Off ${selected.length.toLocaleString("en")} ${selected.length === 1 ? "Account" : "Accounts"}`}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {problem && <Alert tone="error">{problem}</Alert>}
        {children}
        <p className="text-muted text-sm">
          {open.length === 0
            ? "Every account shown already has it."
            : `${countAccounts(accounts.length)} shown. Ones you unselect stay unselected next time.`}
        </p>
        {open.length > 0 && (
          <div className="flex gap-4 text-sm">
            <button type="button" className={LINK} onClick={() => select(open, true)}>
              Select All
            </button>
            <button type="button" className={LINK} onClick={() => select(open, false)}>
              Select None
            </button>
          </div>
        )}
        <ul
          aria-label="Accounts"
          className="border-border divide-border max-h-[45dvh] divide-y overflow-y-auto rounded-lg border"
        >
          {rows.map(({ account, status }) => {
            const off = unselected.has(account.id);
            const text =
              status.text ?? (off && before.has(account.id) ? "Unselected last time" : null);
            return (
              <li key={account.id}>
                <label
                  className={`flex items-center gap-2 px-3 py-1.5 text-sm ${status.done ? "text-muted" : "hover:bg-highlight"}`}
                >
                  <input
                    type="checkbox"
                    checked={status.done || !off}
                    disabled={status.done}
                    onChange={(e) => select([account.id], e.target.checked)}
                    className="size-4 shrink-0"
                  />
                  <TeamEmblem team={account.team} outline="white" />
                  <span className="min-w-0 truncate">{account.name}</span>
                  {account.bulk && <BulkChip />}
                  {text && (
                    <span className="text-muted ml-auto shrink-0 pl-2 text-xs tabular-nums">
                      {text}
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}

/** What was just checked off, and how to undo it. */
export type CheckedOff = { name: string; count: number; undo: () => Promise<unknown> };

/** The Undo bar for the last check-off on a page. */
export function useCheckOffUndo(onProblem: (message: string | null) => void) {
  const [last, setLast] = useState<CheckedOff | null>(null);
  return {
    /** Offers Undo for this one; nothing to offer when no account changed. */
    offer: (done: CheckedOff) => setLast(done.count > 0 ? done : null),
    /** Takes the bar away: something else was saved that Undo would overwrite. */
    withdraw: () => setLast(null),
    bar: (
      <UndoBar
        open={!!last}
        resetKey={last}
        onExpire={() => setLast(null)}
        onUndo={() => {
          setLast(null);
          onProblem(null);
          last?.undo().catch((err: Error) => {
            onProblem(`Couldn't undo checking off ${last.name}: ${err.message}`);
          });
        }}
      >
        Checked off <span className="font-semibold">{last?.name}</span> for{" "}
        {countAccounts(last?.count ?? 0)}.
      </UndoBar>
    ),
  };
}
