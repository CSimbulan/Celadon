"use client";

import { useQuery } from "@apollo/client/react";
import { Layers, Plus, Tags, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { DashboardQuery } from "../operations";
import { accountsHelp } from "../help/accounts";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { AccountsTable } from "./AccountsTable";
import { ExportAccountsButton, ImportAccountsDialog } from "./AccountTransfer";
import { useAccountsOnlySearch } from "./AccountSearch";
import { AddAccountDialog } from "./AddAccountDialog";
import { BulkAccountsDialog } from "./BulkAccountsDialog";
import { useBulkFilter } from "./BulkToggle";
import { DeleteBulkAccountsDialog } from "./DeleteBulkAccountsDialog";
import { ManageGroupsDialog } from "./GroupDialogs";
import { useGroupInfo } from "./Groups";
import { NotesDialog } from "./Notes";
import { NotesFeed } from "./NotesFeed";
import { usePageScope } from "./Scope";
import { Alert, button } from "./ui";

/**
 * The Accounts tab: the accounts table, Add Account, and the notes feed. With `scopeId`
 * (/accounts/<id>, from the side nav) the table and notes show only that account or group.
 */
export function GeneralTab({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(DashboardQuery);
  const [adding, setAdding] = useState(false);
  const [addingBulk, setAddingBulk] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exportProblem, setExportProblem] = useState<string | null>(null);

  const me = data?.me;
  const accounts = me?.accounts ?? [];
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("general", accounts);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const search = useAccountsOnlySearch({
    accounts: pageScope.shown,
    groups: pageScope.scoped ? [] : (me?.groups ?? []),
    groupInfo,
    placeholder: "Account, group, team, friend code or referral code",
  });
  const shown = pageScope.shown.filter(search.matches);
  // Filtered from the side nav, the notes feed shows only those accounts' notes.
  const notes = useMemo(() => {
    if (!me || !pageScope.scoped) return me?.notes ?? [];
    const ids = new Set(pageScope.shown.map((a) => a.id));
    return me.notes.filter((n) => ids.has(n.accountId));
  }, [me, pageScope.scoped, pageScope.shown]);
  // Looked up by id on every render, so the dialog shows notes as they change.
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;

  return (
    <div className="flex flex-col gap-8">
      <HeadingRow help={accountsHelp}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>
            <p className="text-muted mt-1 text-sm">
              Every account at a glance. Click any value to change it.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button.cancel} onClick={() => setImporting(true)}>
              <Upload size={16} aria-hidden />
              Import Accounts
            </button>
            {accounts.length > 0 && <ExportAccountsButton onProblem={setExportProblem} />}
            {accounts.length > 0 && (
              <button type="button" className={button.cancel} onClick={() => setManaging(true)}>
                <Tags size={16} aria-hidden />
                Manage Groups
              </button>
            )}
            {accounts.some((a) => a.bulk) && (
              <button type="button" className={button.cancel} onClick={() => setDeletingBulk(true)}>
                <Trash2 size={16} aria-hidden />
                Delete Bulk Accounts
              </button>
            )}
            <button type="button" className={button.cancel} onClick={() => setAddingBulk(true)}>
              <Layers size={16} aria-hidden />
              Create Bulk Accounts
            </button>
            <button type="button" className={button.save} onClick={() => setAdding(true)}>
              <Plus size={16} aria-hidden />
              Add Account
            </button>
          </div>
        </div>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load your accounts: {error.message}</Alert>}
      {exportProblem && <Alert tone="error">{exportProblem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading your accounts" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">No accounts yet</p>
          <p className="text-muted max-w-sm text-sm">
            Add the Pokémon GO accounts you play to track their team, level, codes and items.
          </p>
          <button type="button" className={button.save} onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden />
            Add Account
          </button>
        </div>
      ) : me ? (
        <div className="flex flex-col gap-4">
          {pageScope.bar}
          {search.box}
          <AccountsTable
            accounts={shown}
            filtering={search.filtering}
            fixedOrder={pageScope.single}
            toolbar={pageScope.scoped ? null : bulk.toggle}
            groups={me.groups}
            groupInfo={groupInfo}
            onOpenNotes={(account) => setNotesFor(account.id)}
          />
        </div>
      ) : null}

      {me && accounts.length > 0 && !pageScope.missing && (
        <NotesFeed notes={notes} accounts={accounts} filterAccounts={pageScope.shown} />
      )}

      <ImportAccountsDialog open={importing} onClose={() => setImporting(false)} />
      <AddAccountDialog open={adding} groups={me?.groups ?? []} onClose={() => setAdding(false)} />
      <BulkAccountsDialog
        open={addingBulk}
        groups={me?.groups ?? []}
        onClose={() => setAddingBulk(false)}
      />
      <DeleteBulkAccountsDialog
        open={deletingBulk}
        accounts={accounts}
        groups={me?.groups ?? []}
        onClose={() => setDeletingBulk(false)}
      />
      <ManageGroupsDialog
        open={managing}
        groups={me?.groups ?? []}
        accounts={accounts}
        infoOf={(id) => groupInfo.get(id)}
        onClose={() => setManaging(false)}
      />
      <NotesDialog account={notesAccount} tab="GENERAL" onClose={() => setNotesFor(null)} />
    </div>
  );
}
