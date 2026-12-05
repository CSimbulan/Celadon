"use client";

import { useState } from "react";
import type { NoteFieldsFragment } from "@/gql/graphql";
import { NOTE_TAB_INFO, NOTE_TABS, type NoteTab } from "@/lib/notes";
import { useNoteTags } from "./NoteTags";
import { NoteItem } from "./Notes";

const selectClass =
  "border-border bg-surface focus:border-brand-text rounded-lg border px-2 py-1.5 text-sm outline-none";

/**
 * Every note on every account and tab (already sorted: open first, High first, soonest due,
 * newest first), with filters for the tab, the account and a tag, and done notes hidden unless
 * asked for.
 */
export function NotesFeed({
  notes,
  accounts,
  filterAccounts = accounts,
}: {
  notes: NoteFieldsFragment[];
  /** Every account, to name each note's account. */
  accounts: readonly { id: string; name: string }[];
  /**
   * The accounts offered in the account filter (General leaves out hidden bulk ones). With one or
   * none (General filtered to one account) the filter isn't shown.
   */
  filterAccounts?: readonly { id: string; name: string }[];
}) {
  const [tab, setTab] = useState<NoteTab | "">("");
  const [accountId, setAccountId] = useState("");
  const [tagId, setTagId] = useState("");
  const [showDone, setShowDone] = useState(false);
  const tags = useNoteTags();
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  // A deleted tag can't stay picked.
  const tagFilter = tags.some((t) => t.id === tagId) ? tagId : "";

  const matches = (n: NoteFieldsFragment) =>
    (!tab || n.tab === tab) &&
    (!accountId || n.accountId === accountId) &&
    (!tagFilter || n.tags.some((t) => t.id === tagFilter));
  const shown = notes.filter((n) => matches(n) && (showDone || !n.done));
  const hiddenDone = notes.filter((n) => n.done && matches(n)).length;

  return (
    <section aria-labelledby="notes-feed" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="notes-feed" className="text-lg font-semibold">
          Notes
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by tab"
            value={tab}
            onChange={(e) => setTab(e.target.value as NoteTab | "")}
            className={selectClass}
          >
            <option value="">All tabs</option>
            {NOTE_TABS.map((t) => (
              <option key={t} value={t}>
                {NOTE_TAB_INFO[t].label}
              </option>
            ))}
          </select>
          {filterAccounts.length > 1 && (
            <select
              aria-label="Filter by account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className={selectClass}
            >
              <option value="">All accounts</option>
              {filterAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          {tags.length > 0 && (
            <select
              aria-label="Filter by tag"
              value={tagFilter}
              onChange={(e) => setTagId(e.target.value)}
              className={selectClass}
            >
              <option value="">All tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showDone}
              onChange={(e) => setShowDone(e.target.checked)}
              className="size-4"
            />
            Show done
          </label>
        </div>
      </div>

      {shown.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Notes feed">
          {shown.map((note) => (
            <NoteItem key={note.id} note={note} accountName={names.get(note.accountId) ?? ""} />
          ))}
        </ul>
      ) : (
        <p className="border-border text-muted rounded-xl border border-dashed p-6 text-center text-sm">
          {notes.length === 0
            ? "No notes yet. Add one from an account's Notes button."
            : hiddenDone > 0 && !showDone
              ? `Nothing open here. ${hiddenDone} done ${hiddenDone === 1 ? "note is" : "notes are"} hidden.`
              : "No notes match these filters."}
        </p>
      )}
    </section>
  );
}
