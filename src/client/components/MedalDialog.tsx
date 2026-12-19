"use client";

import { useMutation } from "@apollo/client/react";
import { useState, type FormEvent } from "react";
import type { MedalFieldsFragment } from "@/gql/graphql";
import {
  customMedalSchema,
  isLegacyMedal,
  MEDAL_DESCRIPTION_MAX,
  MEDAL_NAME_MAX,
  MEDAL_TIERS,
  targetsSchema,
  TIER_INFO,
} from "@/lib/medals";
import { DeleteMedalMutation, SaveMedalMutation } from "../operations";
import { legacyMedalHelp, medalHelp } from "../help/medals";
import { ConfirmDelete, Dialog } from "./Dialog";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

const FORM_ID = "medal-form";

export const formatNumber = (n: number) => n.toLocaleString("en");

/**
 * Add a medal of one's own, or edit a medal: a built-in medal's targets (with a way back to the
 * game's), or everything about one's own (which can also be deleted).
 */
export function MedalDialog({
  medal,
  open,
  onClose,
}: {
  /** The medal to edit, or null to add one. */
  medal: MedalFieldsFragment | null;
  open: boolean;
  onClose: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [remove, removing] = useMutation(DeleteMedalMutation);
  if (medal && isLegacyMedal(medal.id)) {
    // One rank and nothing to edit: just what it is.
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title={medal.name}
        help={legacyMedalHelp}
        actions={
          <button type="button" className={button.cancel} onClick={onClose}>
            Exit
          </button>
        }
      >
        <p className="text-sm">{medal.description}.</p>
        <p className="text-muted mt-2 text-sm">
          One rank: an account has it or doesn&apos;t. Click an account&apos;s cell to set it.
        </p>
      </Dialog>
    );
  }
  return (
    <>
      <Dialog
        open={open && !confirmDelete}
        onClose={onClose}
        title={medal ? `Edit ${medal.name}` : "Add Medal"}
        help={medalHelp(!!medal)}
        actions={
          <>
            <button type="button" className={button.cancel} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" form={FORM_ID} className={button.save}>
              {medal ? "Save" : "Add Medal"}
            </button>
          </>
        }
      >
        {open && (
          <MedalForm
            key={medal?.id ?? "new"}
            medal={medal}
            onClose={onClose}
            onDelete={() => setConfirmDelete(true)}
          />
        )}
      </Dialog>
      <ConfirmDelete
        open={open && confirmDelete}
        title={`Delete ${medal?.name ?? "Medal"}?`}
        busy={removing.loading}
        onCancel={() => setConfirmDelete(false)}
        onDelete={() => {
          remove({ variables: { key: medal!.id } })
            .then(() => {
              setConfirmDelete(false);
              onClose();
            })
            .catch(() => setConfirmDelete(false));
        }}
      >
        Every account&apos;s progress on it is deleted too.
      </ConfirmDelete>
    </>
  );
}

function MedalForm({
  medal,
  onClose,
  onDelete,
}: {
  medal: MedalFieldsFragment | null;
  onClose: () => void;
  onDelete: () => void;
}) {
  const builtIn = !!medal?.builtIn;
  const [name, setName] = useState(medal?.name ?? "");
  const [description, setDescription] = useState(medal?.description ?? "");
  const [targets, setTargets] = useState(
    (medal?.targets ?? [0, 0, 0, 0]).map((t) => (t ? String(t) : "")),
  );
  const [errors, setErrors] = useState<{ name?: string; targets?: string; description?: string }>(
    {},
  );
  const [save, saving] = useMutation(SaveMedalMutation);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving.loading) return;
    const numbers = targets.map((t) => {
      const clean = t.replace(/[,\s]/g, "");
      return clean === "" ? NaN : Number(clean);
    });
    if (numbers.some((n) => Number.isNaN(n))) {
      setErrors({ targets: "Fill in all four targets" });
      return;
    }
    const parsed = builtIn
      ? targetsSchema.safeParse(numbers)
      : customMedalSchema.safeParse({ name, description, targets: numbers });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const field = builtIn ? "targets" : issue.path[0];
        const key = field === "name" || field === "description" ? field : "targets";
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    try {
      await save({
        variables: {
          key: medal?.id,
          input: builtIn
            ? { targets: numbers }
            : { name: name.trim(), description: description.trim(), targets: numbers },
        },
      });
      onClose();
    } catch {
      // Shown from saving.error.
    }
  }

  const error = (text?: string) =>
    text ? <span className="text-danger-text">{text}</span> : undefined;

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {saving.error && <Alert tone="error">{saving.error.message}</Alert>}
      {builtIn ? (
        <p className="text-muted text-sm">
          {medal!.description}. Change the targets if the game has changed them.
        </p>
      ) : (
        <>
          <TextField
            label="Name"
            value={name}
            maxLength={MEDAL_NAME_MAX}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name}
            help={error(errors.name)}
          />
          <TextField
            label="Description"
            placeholder="What it counts"
            value={description}
            maxLength={MEDAL_DESCRIPTION_MAX}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={!!errors.description}
            help={error(errors.description)}
          />
        </>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Targets</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {MEDAL_TIERS.map((tier, i) => (
            <TextField
              key={tier}
              label={TIER_INFO[tier].label}
              inputMode="numeric"
              value={targets[i]}
              onChange={(e) => {
                const value = e.target.value;
                setTargets((t) => t.map((v, j) => (j === i ? value : v)));
              }}
              aria-invalid={!!errors.targets}
            />
          ))}
        </div>
        {errors.targets && <p className="text-danger-text text-xs">{errors.targets}</p>}
      </fieldset>
      {builtIn && medal!.defaultTargets && (
        <p className="text-muted text-sm">
          The game&apos;s targets: {medal!.defaultTargets.map(formatNumber).join(" · ")}.{" "}
          <button
            type="button"
            className="text-blue-text font-medium underline hover:decoration-2"
            onClick={() => setTargets(medal!.defaultTargets!.map(String))}
          >
            Use These
          </button>
        </p>
      )}
      {medal && !builtIn && (
        <button
          type="button"
          onClick={onDelete}
          className="text-danger-text self-start text-sm font-medium underline hover:decoration-2"
        >
          Delete This Medal
        </button>
      )}
    </form>
  );
}
