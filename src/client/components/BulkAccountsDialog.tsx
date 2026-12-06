"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { BULK_DIGITS, BULK_MAX, bulkAccountsSchema, bulkNames } from "@/lib/accounts";
import { nameKey } from "@/lib/names";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { CreateBulkAccountsMutation } from "../operations";
import { bulkAccountsHelp } from "../help/accounts";
import { Dialog } from "./Dialog";
import {
  dialogSelectClass,
  GroupChoiceFields,
  groupVariables,
  NEW_GROUP,
  newGroupProblem,
} from "./GroupChoice";
import type { Group } from "./Groups";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

const EMPTY = { prefix: "", last: "", digits: "4" };
type Draft = typeof EMPTY;
type Problems = Partial<Record<keyof Draft | "newGroupName", string>>;

/** The typed values as `bulkAccountsSchema` input; numbers that aren't numbers stay NaN. */
const toInput = (draft: Draft, startAt: 0 | 1) => ({
  prefix: draft.prefix,
  last: draft.last.trim() === "" ? NaN : Number(draft.last),
  digits: draft.digits.trim() === "" ? NaN : Number(draft.digits),
  startAt,
});

/** What was made, shown once the dialog has saved. */
type Result = { created: number; skipped: string[] };

/**
 * Create Bulk Accounts: a name prefix, the last number and how many digits to pad it to (with
 * numbers starting at 0 or 1), one team and an optional group. Every account made is a bulk
 * account. Names the owner already has are skipped, and the result says which.
 */
export function BulkAccountsDialog({
  open,
  groups,
  onClose,
}: {
  open: boolean;
  groups: readonly Group[];
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [startAt, setStartAt] = useState<0 | 1>(0);
  const [team, setTeam] = useState<Team>("NONE");
  // A new group by default, named after the prefix until its name is typed over (null).
  const [group, setGroup] = useState(NEW_GROUP);
  const [typedGroupName, setTypedGroupName] = useState<string | null>(null);
  const [errors, setErrors] = useState<Problems>({});
  const [result, setResult] = useState<Result | null>(null);
  const [create, { loading, error, reset: resetMutation }] = useMutation(
    CreateBulkAccountsMutation,
  );

  const parsed = bulkAccountsSchema.safeParse(toInput(draft, startAt));
  const names = parsed.success ? bulkNames(parsed.data) : [];
  const newGroupName = typedGroupName ?? draft.prefix.trim();
  // Following the prefix onto a group that already exists (a second batch of "aaa"): use it.
  const sameNameGroup =
    group === NEW_GROUP && typedGroupName === null
      ? groups.find((g) => nameKey(g.name) === nameKey(newGroupName))
      : undefined;

  function close() {
    setDraft(EMPTY);
    setStartAt(0);
    setTeam("NONE");
    setGroup(NEW_GROUP);
    setTypedGroupName(null);
    setErrors({});
    setResult(null);
    resetMutation();
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    // A blank prefix is already its own problem; a group of the same name is used as it is.
    const followingBlank = typedGroupName === null && !newGroupName;
    const groupProblem =
      group === NEW_GROUP && !sameNameGroup && !followingBlank
        ? newGroupProblem(newGroupName, groups)
        : null;
    if (!parsed.success || groupProblem) {
      const next: Problems = {};
      for (const issue of parsed.error?.issues ?? []) {
        const key = issue.path[0] as keyof Draft;
        next[key] ??= issue.message;
      }
      if (groupProblem) next.newGroupName = groupProblem;
      setErrors(next);
      const form = event.currentTarget as HTMLFormElement;
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    try {
      const { data } = await create({
        variables: {
          ...parsed.data,
          team,
          ...(sameNameGroup
            ? { groupId: sameNameGroup.id, newGroupName: null }
            : groupVariables(group, newGroupName)),
        },
      });
      if (data) {
        setResult({
          created: data.createBulkAccounts.created,
          skipped: data.createBulkAccounts.skipped,
        });
      }
    } catch {
      // shown from `error`
    }
  }

  const set = (key: keyof Draft) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    // The group name follows the prefix: its old problem may no longer apply.
    if (key === "prefix" && typedGroupName === null && errors.newGroupName) {
      setErrors((e) => ({ ...e, newGroupName: undefined }));
    }
  };

  const field = (key: keyof Draft, label: string, help: string, extra: object = {}) => (
    <TextField
      label={label}
      value={draft[key]}
      onChange={set(key)}
      help={errors[key] ? <span className="text-danger-text">{errors[key]}</span> : help}
      aria-invalid={!!errors[key]}
      {...extra}
    />
  );

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Create Bulk Accounts"
      help={bulkAccountsHelp}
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
            <button type="submit" form="bulk-accounts" className={button.save} disabled={loading}>
              Create Accounts
            </button>
          </>
        )
      }
    >
      {result ? (
        <div className="flex flex-col gap-3 text-sm">
          <Alert tone={result.created ? "success" : "warning"}>
            {result.created
              ? `Created ${result.created} bulk ${result.created === 1 ? "account" : "accounts"}.`
              : "No accounts were created: you already have every one of those names."}
          </Alert>
          {result.skipped.length > 0 && (
            <div>
              <p className="font-medium">
                Skipped {result.skipped.length} that already{" "}
                {result.skipped.length === 1 ? "exists" : "exist"}:
              </p>
              <p className="text-muted mt-1 max-h-32 overflow-y-auto break-words">
                {result.skipped.join(", ")}
              </p>
            </div>
          )}
        </div>
      ) : (
        <form id="bulk-accounts" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
          {error && (
            <Alert tone="error" className="sm:col-span-2">
              {error.message}
            </Alert>
          )}
          <div className="sm:col-span-2">
            {field("prefix", "Name Prefix", "Each name is this followed by its number.", {
              autoFocus: true,
              placeholder: "aaa",
            })}
          </div>
          {field("last", "Last Number", `The final account. At most ${BULK_MAX} at once.`, {
            inputMode: "numeric",
            placeholder: "50",
          })}
          {field("digits", "Digits", "Numbers are padded with zeros to this many digits.", {
            inputMode: "numeric",
            min: BULK_DIGITS.min,
            max: BULK_DIGITS.max,
          })}
          <fieldset className="flex flex-col gap-1 sm:col-span-2">
            <legend className="mb-1 text-sm font-medium">Start At</legend>
            <div className="flex gap-4 text-sm">
              {([0, 1] as const).map((n) => (
                <label key={n} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="bulk-start"
                    checked={startAt === n}
                    onChange={() => setStartAt(n)}
                    className="size-4"
                  />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1">
            <label htmlFor="bulk-accounts-team" className="text-sm font-medium">
              Team
            </label>
            <select
              id="bulk-accounts-team"
              value={team}
              onChange={(e) => setTeam(e.target.value as Team)}
              className={dialogSelectClass}
            >
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {TEAM_INFO[t].label}
                </option>
              ))}
            </select>
          </div>
          <GroupChoiceFields
            id="bulk-accounts-group"
            groups={groups}
            group={group}
            onGroup={(next) => {
              setGroup(next);
              if (errors.newGroupName) setErrors((x) => ({ ...x, newGroupName: undefined }));
            }}
            newGroupName={newGroupName}
            onNewGroupName={(name) => {
              setTypedGroupName(name);
              if (errors.newGroupName && !newGroupProblem(name, groups)) {
                setErrors((x) => ({ ...x, newGroupName: undefined }));
              }
            }}
            problem={errors.newGroupName}
            focusNewName={false}
            help={
              sameNameGroup
                ? `You already have this group: the accounts join ${sameNameGroup.name}.`
                : typedGroupName === null
                  ? "Named after the prefix unless you change it. Created along with the accounts."
                  : "The group is created along with the accounts."
            }
          />
          <p className="text-muted text-sm sm:col-span-2" aria-live="polite">
            {names.length > 0
              ? `Creates ${names.length} bulk ${names.length === 1 ? "account" : "accounts"}: ${
                  names.length === 1 ? names[0] : `${names[0]} to ${names.at(-1)}`
                }. Names you already have are skipped.`
              : "Enter a prefix and the last number to see the names."}
          </p>
        </form>
      )}
    </Dialog>
  );
}
