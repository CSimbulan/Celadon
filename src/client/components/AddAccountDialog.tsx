"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { COUNT_MAX, fieldError, LEVEL, newAccountSchema } from "@/lib/accounts";
import { GROUP_NAME_MAX, groupNameError, sortGroups } from "@/lib/groups";
import { noteTextSchema } from "@/lib/notes";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { CreateAccountMutation } from "../operations";
import { Dialog } from "./Dialog";
import type { Group } from "./Groups";
import { emptyNoteDraft, NoteDraftFields, type NoteDraft } from "./Notes";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

const EMPTY = {
  name: "",
  team: "NONE" as Team,
  level: "1",
  friendCode: "",
  referralCode: "",
  raidPasses: "0",
  remoteRaidPasses: "0",
  maxParticles: "0",
};
type Draft = typeof EMPTY;

/** The Group dropdown's value for "make a new group" (otherwise a group id, or "" for none). */
const NEW_GROUP = "__new__";

const selectClass =
  // White, list included, like the text boxes beside it (other dropdowns stay sage).
  "white-options border-border bg-field focus:border-brand-text focus:ring-brand/30 rounded-lg border px-3 py-2.5 text-base outline-none focus:ring-2 sm:text-sm";

const NUMBER_FIELDS = ["level", "raidPasses", "remoteRaidPasses", "maxParticles"] as const;

/** The typed values as an account input; numbers that aren't numbers stay NaN, so Zod says so. */
function toInput(draft: Draft) {
  const numbers = Object.fromEntries(
    NUMBER_FIELDS.map((key) => [key, draft[key].trim() === "" ? NaN : Number(draft[key])]),
  );
  return { ...draft, ...numbers };
}

type Problems = Partial<Record<keyof Draft | "newGroupName" | "note", string>>;

/**
 * Add Account: every field at once, plus a group (an existing one, or a new one named here and
 * created with the account) and a General note. Escape, a click outside or Cancel with something
 * typed asks "Discard Changes?" first.
 */
export function AddAccountDialog({
  open,
  groups,
  onClose,
}: {
  open: boolean;
  groups: readonly Group[];
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [group, setGroup] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [note, setNote] = useState<NoteDraft>(emptyNoteDraft);
  const [errors, setErrors] = useState<Problems>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [create, { loading, error }] = useMutation(CreateAccountMutation);

  const dirty =
    (Object.keys(EMPTY) as (keyof Draft)[]).some((k) => draft[k] !== EMPTY[k]) ||
    group !== "" ||
    newGroupName.trim() !== "" ||
    note.text.trim() !== "";

  function reset() {
    setDraft(EMPTY);
    setGroup("");
    setNewGroupName("");
    setNote(emptyNoteDraft());
    setErrors({});
    setConfirmDiscard(false);
  }

  /** The new group name's problem, if it's being made: blank, too long, or already taken. */
  function newGroupProblem(name: string): string | null {
    const problem = groupNameError(name);
    if (problem) return problem;
    const key = name.trim().toLowerCase();
    return groups.some((g) => g.name.toLowerCase() === key)
      ? "A group with that name already exists"
      : null;
  }

  function requestClose() {
    if (dirty) setConfirmDiscard(true);
    else {
      reset();
      onClose();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = newAccountSchema.safeParse(toInput(draft));
    const making = group === NEW_GROUP;
    const groupProblem = making ? newGroupProblem(newGroupName) : null;
    // A blank note is no note; anything typed must be a valid one.
    const noteText = note.text.trim() ? noteTextSchema.safeParse(note.text) : null;
    if (!parsed.success || groupProblem || (noteText && !noteText.success)) {
      const next: Problems = {};
      for (const issue of parsed.error?.issues ?? []) {
        const key = issue.path[0] as keyof Draft;
        next[key] ??= issue.message;
      }
      if (groupProblem) next.newGroupName = groupProblem;
      if (noteText && !noteText.success) next.note = noteText.error.issues[0]?.message;
      setErrors(next);
      // The dialog scrolls on phones: bring the first problem into view.
      const form = event.currentTarget as HTMLFormElement;
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    try {
      await create({
        variables: {
          input: parsed.data,
          groupId: group && !making ? group : null,
          newGroupName: making ? newGroupName.trim() : null,
          note: noteText?.success
            ? {
                text: noteText.data,
                priority: note.high ? "HIGH" : "NORMAL",
                category: note.category,
              }
            : null,
        },
      });
    } catch {
      return; // shown from `error`
    }
    reset();
    onClose();
  }

  const set = (key: keyof Draft) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setDraft((d) => ({ ...d, [key]: value }));
    // Clear a field's error as soon as it's fixed.
    if (errors[key]) {
      const numeric = (NUMBER_FIELDS as readonly string[]).includes(key);
      const value2 = numeric ? (value.trim() === "" ? NaN : Number(value)) : value;
      if (!fieldError(key, value2)) setErrors((e) => ({ ...e, [key]: undefined }));
    }
  };

  const field = (key: keyof Draft, label: string, extra: object = {}) => (
    <TextField
      label={label}
      value={draft[key]}
      onChange={set(key)}
      help={errors[key] ? <span className="text-danger-text">{errors[key]}</span> : undefined}
      aria-invalid={!!errors[key]}
      {...extra}
    />
  );

  return (
    <Dialog
      open={open}
      onClose={requestClose}
      title={confirmDiscard ? "Discard Changes?" : "Add Account"}
      actions={
        confirmDiscard ? (
          <>
            <button
              type="button"
              className={button.cancel}
              onClick={() => setConfirmDiscard(false)}
            >
              Keep Editing
            </button>
            <button
              type="button"
              className={button.danger}
              onClick={() => {
                reset();
                onClose();
              }}
            >
              Discard
            </button>
          </>
        ) : (
          <>
            <button type="button" className={button.cancel} onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" form="add-account" className={button.save} disabled={loading}>
              Add Account
            </button>
          </>
        )
      }
    >
      {confirmDiscard ? (
        <p className="text-muted text-sm">What you typed for this account will be lost.</p>
      ) : (
        <form id="add-account" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
          {error && (
            <Alert tone="error" className="sm:col-span-2">
              {error.message}
            </Alert>
          )}
          <div className="sm:col-span-2">
            {field("name", "Name", { autoFocus: true, placeholder: "Trainer name", maxLength: 40 })}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="add-account-team" className="text-sm font-medium">
              Team
            </label>
            <select
              id="add-account-team"
              value={draft.team}
              onChange={(e) => setDraft((d) => ({ ...d, team: e.target.value as Team }))}
              className={selectClass}
            >
              {TEAMS.map((team) => (
                <option key={team} value={team}>
                  {TEAM_INFO[team].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="add-account-group" className="text-sm font-medium">
              Group
            </label>
            <select
              id="add-account-group"
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                if (errors.newGroupName) setErrors((x) => ({ ...x, newGroupName: undefined }));
              }}
              className={selectClass}
            >
              <option value="">No Group</option>
              {sortGroups(groups).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.favorite ? `★ ${g.name}` : g.name}
                </option>
              ))}
              <option value={NEW_GROUP}>New Group</option>
            </select>
          </div>
          {group === NEW_GROUP && (
            <div className="sm:col-span-2">
              <TextField
                label="New Group Name"
                value={newGroupName}
                onChange={(e) => {
                  setNewGroupName(e.target.value);
                  if (errors.newGroupName && !newGroupProblem(e.target.value)) {
                    setErrors((x) => ({ ...x, newGroupName: undefined }));
                  }
                }}
                maxLength={GROUP_NAME_MAX}
                autoFocus
                aria-invalid={!!errors.newGroupName}
                help={
                  errors.newGroupName ? (
                    <span className="text-danger-text">{errors.newGroupName}</span>
                  ) : (
                    "The group is created along with the account."
                  )
                }
              />
            </div>
          )}
          {field("level", "Level", { inputMode: "numeric", min: LEVEL.min, max: LEVEL.max })}
          {field("friendCode", "Friend Code", {
            inputMode: "numeric",
            placeholder: "1234 5678 9012",
          })}
          {field("referralCode", "Referral Code", { autoCapitalize: "characters" })}
          {field("raidPasses", "Raid Passes", { inputMode: "numeric", max: COUNT_MAX })}
          {field("remoteRaidPasses", "Remote Raid Passes", { inputMode: "numeric" })}
          {field("maxParticles", "Max Particles", { inputMode: "numeric" })}
          <div className="border-border border-t pt-3 sm:col-span-2">
            <NoteDraftFields
              id="add-account-note"
              draft={note}
              onChange={(next) => {
                setNote(next);
                if (errors.note) setErrors((x) => ({ ...x, note: undefined }));
              }}
              problem={errors.note}
            />
          </div>
        </form>
      )}
    </Dialog>
  );
}
