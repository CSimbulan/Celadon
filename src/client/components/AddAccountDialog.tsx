"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { COUNT_MAX, fieldError, LEVEL, NAME_MAX, newAccountSchema } from "@/lib/accounts";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { CreateAccountMutation } from "../operations";
import { addAccountHelp } from "../help/accounts";
import { Dialog } from "./Dialog";
import {
  dialogSelectClass as selectClass,
  GroupChoiceFields,
  groupVariables,
  NEW_GROUP,
  newGroupProblem as groupProblemIn,
} from "./GroupChoice";
import type { Group } from "./Groups";
import { draftExtras, PendingNotes, useUnsavedNotes, type NoteDraft } from "./Notes";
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
  coins: "0",
  rareCandy: "0",
  rareCandyXl: "0",
};
type Draft = typeof EMPTY;

const NUMBER_FIELDS = [
  "level",
  "raidPasses",
  "remoteRaidPasses",
  "maxParticles",
  "coins",
  "rareCandy",
  "rareCandyXl",
] as const;

/** A typed count ("1,500" is fine, like the table's cells); not a number, or blank, is NaN. */
const typedNumber = (raw: string) => (raw.trim() === "" ? NaN : Number(raw.replace(/,/g, "")));

/** The typed values as an account input; numbers that aren't numbers stay NaN, so Zod says so. */
function toInput(draft: Draft) {
  const numbers = Object.fromEntries(NUMBER_FIELDS.map((key) => [key, typedNumber(draft[key])]));
  return { ...draft, ...numbers };
}

type Problems = Partial<Record<keyof Draft | "newGroupName", string>>;

/**
 * Add Account: every field at once, plus a group (an existing one, or a new one named here and
 * created with the account) and General notes (written in Add Note, created with the account).
 * Escape, a click outside or Cancel with something typed asks "Discard Changes?" first.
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
  const [notes, setNotes] = useState<NoteDraft[]>([]);
  // A note typed in Add Note but not saved to the list yet.
  const { guard, anyUnsaved } = useUnsavedNotes();
  const [bulk, setBulk] = useState(false);
  const [errors, setErrors] = useState<Problems>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [create, { loading, error }] = useMutation(CreateAccountMutation);

  const dirty =
    (Object.keys(EMPTY) as (keyof Draft)[]).some((k) => draft[k] !== EMPTY[k]) ||
    group !== "" ||
    bulk ||
    newGroupName.trim() !== "" ||
    notes.length > 0;

  function reset() {
    setDraft(EMPTY);
    setGroup("");
    setNewGroupName("");
    setNotes([]);
    setBulk(false);
    setErrors({});
    setConfirmDiscard(false);
  }

  const newGroupProblem = (name: string) => groupProblemIn(name, groups);

  function requestClose() {
    if (dirty || anyUnsaved()) setConfirmDiscard(true);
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
    if (!parsed.success || groupProblem) {
      const next: Problems = {};
      for (const issue of parsed.error?.issues ?? []) {
        const key = issue.path[0] as keyof Draft;
        next[key] ??= issue.message;
      }
      if (groupProblem) next.newGroupName = groupProblem;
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
          input: { ...parsed.data, bulk },
          ...groupVariables(group, newGroupName),
          // Each was checked when Add Note saved it.
          notes: notes.map((note) => ({
            text: note.text,
            priority: note.high ? "HIGH" : "NORMAL",
            ...draftExtras(note),
          })),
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
      const value2 = numeric ? typedNumber(value) : value;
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
      help={confirmDiscard ? undefined : addAccountHelp}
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
      {confirmDiscard && (
        <p className="text-muted text-sm">What you typed for this account will be lost.</p>
      )}
      {/* Hidden rather than unmounted while asking, so Keep Editing finds a half-written note. */}
      <form
        id="add-account"
        onSubmit={submit}
        noValidate
        hidden={confirmDiscard}
        className="grid gap-3 sm:grid-cols-2"
      >
        {error && (
          <Alert tone="error" className="sm:col-span-2">
            {error.message}
          </Alert>
        )}
        <div className="sm:col-span-2">
          {field("name", "Name", {
            autoFocus: true,
            placeholder: "Trainer name",
            maxLength: NAME_MAX,
          })}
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
        <GroupChoiceFields
          id="add-account-group"
          groups={groups}
          group={group}
          onGroup={(next) => {
            setGroup(next);
            if (errors.newGroupName) setErrors((x) => ({ ...x, newGroupName: undefined }));
          }}
          newGroupName={newGroupName}
          onNewGroupName={(name) => {
            setNewGroupName(name);
            if (errors.newGroupName && !newGroupProblem(name)) {
              setErrors((x) => ({ ...x, newGroupName: undefined }));
            }
          }}
          problem={errors.newGroupName}
          help="The group is created along with the account."
        />
        {field("level", "Level", { inputMode: "numeric", min: LEVEL.min, max: LEVEL.max })}
        {field("friendCode", "Friend Code", {
          inputMode: "numeric",
          placeholder: "1234 5678 9012",
        })}
        {field("referralCode", "Referral Code", { autoCapitalize: "characters" })}
        {field("raidPasses", "Raid Passes", { inputMode: "numeric", max: COUNT_MAX })}
        {field("remoteRaidPasses", "Remote Raid Passes", { inputMode: "numeric" })}
        {field("maxParticles", "Max Particles", { inputMode: "numeric" })}
        {field("coins", "Coins", { inputMode: "numeric" })}
        {field("rareCandy", "Rare Candy", { inputMode: "numeric" })}
        {field("rareCandyXl", "Rare Candy XL", { inputMode: "numeric" })}
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
          <input
            type="checkbox"
            checked={bulk}
            onChange={(e) => setBulk(e.target.checked)}
            className="size-4"
          />
          Bulk Account
          <span className="text-muted font-normal">
            (hidden on every page unless Show bulk accounts is on)
          </span>
        </label>
        <div className="border-border flex flex-col gap-2 border-t pt-3 sm:col-span-2">
          <h3 className="text-sm font-medium">Notes</h3>
          {guard(
            <PendingNotes
              notes={notes}
              onChange={setNotes}
              hint="Saved when you click Add Account."
            />,
          )}
        </div>
      </form>
    </Dialog>
  );
}
