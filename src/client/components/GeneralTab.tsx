"use client";

import { useQuery } from "@apollo/client/react";
import { Plus } from "lucide-react";
import { useState } from "react";
import { DashboardQuery } from "../operations";
import { AccountsTable } from "./AccountsTable";
import { AddAccountDialog } from "./AddAccountDialog";
import { NotesDialog } from "./Notes";
import { NotesFeed } from "./NotesFeed";
import { Alert, button } from "./ui";

/** The General tab: the accounts table, Add Account, and the notes feed. */
export function GeneralTab() {
  const { data, loading, error } = useQuery(DashboardQuery);
  const [adding, setAdding] = useState(false);
  const [notesFor, setNotesFor] = useState<string | null>(null);

  const me = data?.me;
  const accounts = me?.accounts ?? [];
  // Looked up by id on every render, so the dialog shows notes as they change.
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">General</h1>
          <p className="text-muted mt-1 text-sm">
            Every account at a glance. Click any value to change it.
          </p>
        </div>
        <button type="button" className={button.save} onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden />
          Add Account
        </button>
      </div>

      {error && <Alert tone="error">Couldn&apos;t load your accounts: {error.message}</Alert>}

      {loading && !me ? (
        <div role="status" className="text-muted p-8 text-center text-sm">
          Loading your accounts…
        </div>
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
        <AccountsTable
          meId={me.id}
          accounts={accounts}
          onOpenNotes={(account) => setNotesFor(account.id)}
        />
      ) : null}

      {me && accounts.length > 0 && <NotesFeed notes={me.notes} accounts={accounts} />}

      <AddAccountDialog open={adding} onClose={() => setAdding(false)} />
      <NotesDialog account={notesAccount} tab="GENERAL" onClose={() => setNotesFor(null)} />
    </div>
  );
}
