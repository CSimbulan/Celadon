"use client";

import { useMutation } from "@apollo/client/react";
import { useMemo, useState } from "react";
import { sortGroups } from "@/lib/groups";
import { DeleteAccountsMutation } from "../operations";
import { deleteBulkAccountsHelp } from "../help/accounts";
import { Dialog } from "./Dialog";
import { dialogSelectClass } from "./GroupChoice";
import type { Group } from "./Groups";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

type BulkAccount = { id: string; name: string; bulk: boolean; groupId?: string | null };

/** The Group filter's value for accounts in no group ("" is any group). */
const NO_GROUP = "__none__";

/**
 * Delete Bulk Accounts: every bulk account with a checkbox, narrowed by name and group, with
 * Select Shown and Clear Selection; Delete asks once more before deleting them and everything
 * tracked for them.
 */
export function DeleteBulkAccountsDialog({
  open,
  accounts,
  groups,
  onClose,
}: {
  open: boolean;
  /** Every account (in General order); only the bulk ones are listed. */
  accounts: readonly BulkAccount[];
  groups: readonly Group[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [remove, { loading, error, reset }] = useMutation(DeleteAccountsMutation);

  const bulk = useMemo(() => accounts.filter((a) => a.bulk), [accounts]);
  const groupName = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);
  // Only groups that have bulk accounts are worth filtering by.
  const bulkGroups = sortGroups(groups).filter((g) => bulk.some((a) => a.groupId === g.id));
  const q = query.trim().toLowerCase();
  const shown = bulk.filter(
    (a) =>
      (!q || a.name.toLowerCase().includes(q)) &&
      (!groupFilter || (groupFilter === NO_GROUP ? !a.groupId : a.groupId === groupFilter)),
  );
  // Accounts deleted elsewhere (or unmarked) drop out of the selection.
  const selected = bulk.filter((a) => picked.has(a.id));

  function close() {
    setQuery("");
    setGroupFilter("");
    setPicked(new Set());
    setConfirming(false);
    reset();
    onClose();
  }

  function toggle(id: string, on: boolean) {
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function deleteSelected() {
    try {
      await remove({ variables: { ids: selected.map((a) => a.id) } });
    } catch {
      setConfirming(false);
      return; // shown from `error`
    }
    close();
  }

  const count = selected.length;
  const accountsWord = count === 1 ? "Account" : "Accounts";

  return (
    <Dialog
      open={open}
      onClose={confirming ? () => setConfirming(false) : close}
      title={confirming ? `Delete ${count} Bulk ${accountsWord}?` : "Delete Bulk Accounts"}
      help={confirming ? undefined : deleteBulkAccountsHelp}
      actions={
        confirming ? (
          <>
            <button type="button" className={button.cancel} onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={button.danger}
              onClick={deleteSelected}
              disabled={loading}
            >
              Delete
            </button>
          </>
        ) : (
          <>
            <button type="button" className={button.cancel} onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className={button.danger}
              onClick={() => setConfirming(true)}
              disabled={count === 0}
            >
              Delete
            </button>
          </>
        )
      }
    >
      {confirming ? (
        <p className="text-muted text-sm">
          {count === 1 ? `${selected[0]!.name} and everything` : "These accounts and everything"}{" "}
          tracked for {count === 1 ? "it" : "them"} (notes, lucky friends, battle parties, Outbox,
          Wishlist, Unown, medals and gyms) will be deleted. This can&apos;t be undone.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {error && <Alert tone="error">{error.message}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Filter by Name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. aaa"
              autoFocus
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="delete-bulk-group" className="text-sm font-medium">
                Group
              </label>
              <select
                id="delete-bulk-group"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className={dialogSelectClass}
              >
                <option value="">Any Group</option>
                <option value={NO_GROUP}>No Group</option>
                {bulkGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              className={button.cancel}
              onClick={() => setPicked((p) => new Set([...p, ...shown.map((a) => a.id)]))}
              disabled={shown.length === 0}
            >
              Select Shown
            </button>
            <button
              type="button"
              className={button.cancel}
              onClick={() => setPicked(new Set())}
              disabled={count === 0}
            >
              Clear Selection
            </button>
            <span className="text-muted" role="status">
              {count} of {bulk.length} selected
            </span>
          </div>
          {shown.length === 0 ? (
            <p className="text-muted py-4 text-center text-sm">
              {bulk.length === 0 ? "You have no bulk accounts." : "No bulk accounts match."}
            </p>
          ) : (
            <ul
              aria-label="Bulk accounts"
              className="border-border divide-border max-h-72 divide-y overflow-y-auto rounded-lg border"
            >
              {shown.map((a) => (
                <li key={a.id}>
                  <label className="hover:bg-highlight flex items-center gap-2 px-3 py-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={picked.has(a.id)}
                      onChange={(e) => toggle(a.id, e.target.checked)}
                      className="size-4"
                    />
                    <span className="min-w-0 flex-1 truncate">{a.name}</span>
                    {a.groupId && (
                      <span className="text-muted truncate text-xs">
                        {groupName.get(a.groupId)}
                      </span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Dialog>
  );
}
