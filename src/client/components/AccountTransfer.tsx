"use client";

import { CombinedGraphQLErrors } from "@apollo/client";
import { useApolloClient } from "@apollo/client/react";
import { Download } from "lucide-react";
import { useId, useState, type ChangeEvent } from "react";
import { exportFileName, IMPORT_BYTES_MAX } from "@/lib/account-transfer";
import type { ImportSummaryFieldsFragment } from "@/gql/graphql";
import { AccountExportQuery, ImportAccountsMutation, ImportPreviewQuery } from "../operations";
import { importAccountsHelp } from "../help/accounts";
import { Dialog } from "./Dialog";
import { Alert, button } from "./ui";

type Summary = ImportSummaryFieldsFragment;

/** An error's message lines, for showing (the server lists a file's problems one per line). */
function problemsOf(err: unknown): string[] {
  const message = CombinedGraphQLErrors.is(err)
    ? (err.errors[0]?.message ?? err.message)
    : err instanceof Error
      ? err.message
      : "Something went wrong";
  return message.split("\n").filter(Boolean);
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/**
 * Export Accounts: downloads every account and everything tracked for it as
 * "<name>_account_data_<date>.json". `onProblem` shows what went wrong (null clears it).
 */
export function ExportAccountsButton({
  onProblem,
}: {
  onProblem: (message: string | null) => void;
}) {
  const client = useApolloClient();
  const [busy, setBusy] = useState(false);

  async function exportNow() {
    setBusy(true);
    onProblem(null);
    try {
      const { data } = await client.query({ query: AccountExportQuery, fetchPolicy: "no-cache" });
      if (!data) throw new Error("The export came back empty");
      const url = URL.createObjectURL(new Blob([data.accountExport], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = exportFileName(data.me.name, data.me.email, new Date());
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err) {
      onProblem(`Couldn't export your accounts: ${problemsOf(err).join(" ")}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className={button.cancel} onClick={exportNow} disabled={busy}>
      <Download size={16} aria-hidden />
      Export Accounts
    </button>
  );
}

/** "Ash, Brock and Misty" with the full list scrollable when it's long. */
function NameList({ names }: { names: readonly string[] }) {
  return <p className="text-muted mt-1 max-h-32 overflow-y-auto break-words">{names.join(", ")}</p>;
}

/** What else an import brings along (groups, tags, columns, boards, medals), as one line each. */
function extrasOf(s: Summary): string[] {
  return [
    s.newGroups.length > 0 &&
      `${plural(s.newGroups.length, "new group")}: ${s.newGroups.join(", ")}`,
    s.newTags.length > 0 && `${plural(s.newTags.length, "new note tag")}: ${s.newTags.join(", ")}`,
    s.newWishlistColumns > 0 && plural(s.newWishlistColumns, "new Wishlist column"),
    s.newBoards.length > 0 &&
      `${plural(s.newBoards.length, "new Currently Working On board")}: ${s.newBoards.join(", ")}`,
    s.newMedals > 0 && plural(s.newMedals, "new medal of your own", "new medals of your own"),
    s.changedMedals > 0 && `Changed targets for ${plural(s.changedMedals, "medal")}`,
  ].filter((line): line is string => !!line);
}

/**
 * Import Accounts: pick an export file; it's checked and previewed (what would be added and what
 * skipped) before Import saves anything. Accounts whose names you already have are skipped.
 */
export function ImportAccountsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const client = useApolloClient();
  const inputId = useId();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [preview, setPreview] = useState<Summary | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Summary | null>(null);

  function close() {
    setFile(null);
    setPreview(null);
    setProblems([]);
    setResult(null);
    onClose();
  }

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    setPreview(null);
    setProblems([]);
    setFile(null);
    if (!picked) return;
    if (picked.size > IMPORT_BYTES_MAX) {
      setProblems([
        `That file is too big to import (the most is ${IMPORT_BYTES_MAX / 1024 / 1024} MB)`,
      ]);
      return;
    }
    setBusy(true);
    try {
      const text = await picked.text();
      setFile({ name: picked.name, text });
      const { data } = await client.query({
        query: ImportPreviewQuery,
        variables: { data: text },
        fetchPolicy: "no-cache",
      });
      if (data) setPreview(data.importPreview);
    } catch (err) {
      setProblems(problemsOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function importNow() {
    if (!file) return;
    setBusy(true);
    setProblems([]);
    try {
      const { data } = await client.mutate({
        mutation: ImportAccountsMutation,
        variables: { data: file.text },
      });
      if (!data) throw new Error("The import came back empty");
      setResult(data.importAccounts.summary);
    } catch (err) {
      setProblems(problemsOf(err));
      return;
    } finally {
      setBusy(false);
    }
    // The import touches nearly every list: fetch the page again from scratch. Resetting cancels
    // requests already on their way (reported as "aborted"), which is fine: they're fetched again.
    void client.resetStore().catch(() => {});
  }

  const summary = result ?? preview;
  const extras = summary ? extrasOf(summary) : [];

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Import Accounts"
      help={importAccountsHelp}
      actions={
        result ? (
          <button type="button" className={button.cancel} onClick={close}>
            Exit
          </button>
        ) : (
          <>
            <button type="button" className={button.cancel} onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className={button.save}
              onClick={importNow}
              disabled={busy || !preview || preview.accounts.length === 0}
            >
              Import
            </button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        {!result && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={inputId} className="font-medium">
              Export File
            </label>
            <input
              id={inputId}
              type="file"
              accept=".json,application/json"
              onChange={pick}
              disabled={busy}
              className="file:border-blue-text file:text-blue-text hover:file:bg-celadon-blue/20 text-sm file:mr-3 file:rounded-lg file:border file:bg-transparent file:px-3 file:py-1.5 file:font-medium"
            />
            <p className="text-muted text-xs">
              A file from Export Accounts. Accounts with names you already have are skipped.
            </p>
          </div>
        )}

        {busy && !summary && <p className="text-muted">Checking the file…</p>}

        {problems.length > 0 && (
          <Alert tone="error">
            {problems.length === 1 ? (
              problems[0]
            ) : (
              <ul className="list-disc pl-4">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        {summary && (
          <>
            {result ? (
              <Alert tone={result.accounts.length ? "success" : "warning"}>
                {result.accounts.length
                  ? `Imported ${plural(result.accounts.length, "account")}.`
                  : "No accounts were imported."}
              </Alert>
            ) : summary.accounts.length ? (
              <div>
                <p className="font-medium">Adds {plural(summary.accounts.length, "account")}:</p>
                <NameList names={summary.accounts} />
              </div>
            ) : (
              <Alert tone="warning">
                Nothing to import: you already have every account in this file.
              </Alert>
            )}
            {summary.skipped.length > 0 && (
              <div>
                <p className="font-medium">
                  {result ? "Skipped" : "Skips"} {summary.skipped.length} you already have:
                </p>
                <NameList names={summary.skipped} />
              </div>
            )}
            {extras.length > 0 && summary.accounts.length > 0 && (
              <div>
                <p className="font-medium">{result ? "Also added" : "Also adds"}:</p>
                <ul className="text-muted mt-1 list-disc pl-5">
                  {extras.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.warnings.length > 0 && summary.accounts.length > 0 && (
              <Alert tone="warning">
                <ul className="list-disc pl-4">
                  {summary.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Alert>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
