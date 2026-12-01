"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import { COUNT_MAX, fieldError, LEVEL, newAccountSchema } from "@/lib/accounts";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { CreateAccountMutation } from "../operations";
import { Dialog } from "./Dialog";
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

const NUMBER_FIELDS = ["level", "raidPasses", "remoteRaidPasses", "maxParticles"] as const;

/** The typed values as an account input; numbers that aren't numbers stay NaN, so Zod says so. */
function toInput(draft: Draft) {
  const numbers = Object.fromEntries(
    NUMBER_FIELDS.map((key) => [key, draft[key].trim() === "" ? NaN : Number(draft[key])]),
  );
  return { ...draft, ...numbers };
}

/**
 * Add Account: every field at once. Escape, a click outside or Cancel with something typed asks
 * "Discard Changes?" first.
 */
export function AddAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [create, { loading, error }] = useMutation(CreateAccountMutation);

  const dirty = (Object.keys(EMPTY) as (keyof Draft)[]).some((k) => draft[k] !== EMPTY[k]);

  function reset() {
    setDraft(EMPTY);
    setErrors({});
    setConfirmDiscard(false);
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
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Draft;
        next[key] ??= issue.message;
      }
      setErrors(next);
      // The dialog scrolls on phones: bring the first problem into view.
      const form = event.currentTarget as HTMLFormElement;
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    try {
      await create({ variables: { input: parsed.data } });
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
              // White, list included, like the text boxes beside it (other dropdowns stay sage).
              className="white-options border-border bg-field focus:border-brand-text focus:ring-brand/30 rounded-lg border px-3 py-2.5 text-base outline-none focus:ring-2 sm:text-sm"
            >
              {TEAMS.map((team) => (
                <option key={team} value={team}>
                  {TEAM_INFO[team].label}
                </option>
              ))}
            </select>
          </div>
          {field("level", "Level", { inputMode: "numeric", min: LEVEL.min, max: LEVEL.max })}
          {field("friendCode", "Friend Code", {
            inputMode: "numeric",
            placeholder: "1234 5678 9012",
          })}
          {field("referralCode", "Referral Code", { autoCapitalize: "characters" })}
          {field("raidPasses", "Raid Passes", { inputMode: "numeric", max: COUNT_MAX })}
          {field("remoteRaidPasses", "Remote Raid Passes", { inputMode: "numeric" })}
          {field("maxParticles", "Max Particles", { inputMode: "numeric" })}
        </form>
      )}
    </Dialog>
  );
}
