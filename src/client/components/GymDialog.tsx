"use client";

import { useMutation } from "@apollo/client/react";
import { useId, useState, type FormEvent } from "react";
import {
  formatCoordinates,
  GYM_NAME_MAX,
  gymAddedAtSchema,
  gymKey,
  gymNameSchema,
  GYMS_MAX,
  parseGymLocation,
} from "@/lib/gyms";
import { AddGymMutation, UpdateGymMutation } from "../operations";
import { gymHelp } from "../help/gyms";
import { Dialog } from "./Dialog";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

export type Gym = {
  id: string;
  accountId: string;
  latitude: number;
  longitude: number;
  name: string;
  addedAt: string;
};

type Account = { id: string; name: string };

/**
 * What the dialog is doing: adding a gym to some accounts (one account's +, or a group's +, named
 * `target`) or editing one gym.
 */
export type GymDialogMode =
  { kind: "add"; accountIds: string[]; target: string } | { kind: "edit"; gym: Gym };

const FORM_ID = "gym-form";

/**
 * Add a gym (coordinates or a full Google Maps link, an optional name and when the Pokémon went
 * in) to one account or a whole group, or edit one. Adding can start from a gym already on the
 * page (Copy From). Accounts that already have the gym, or are full, are skipped, and the dialog
 * says which first.
 */
export function GymDialog({
  mode,
  accounts,
  gyms,
  onClose,
}: {
  mode: GymDialogMode | null;
  /** Every account (for names and for Copy From). */
  accounts: Account[];
  /** Every gym of every account. */
  gyms: Gym[];
  onClose: () => void;
}) {
  const editing = mode?.kind === "edit" ? mode.gym : null;
  return (
    <Dialog
      open={!!mode}
      onClose={onClose}
      title={editing ? "Edit Gym" : mode?.kind === "add" ? `Add Gym to ${mode.target}` : ""}
      help={gymHelp(!!editing)}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={FORM_ID} className={button.save}>
            {editing ? "Save" : "Add"}
          </button>
        </>
      }
    >
      {/* Keyed so each opening starts fresh. */}
      {mode && (
        <GymForm
          key={editing ? editing.id : `add:${mode.kind === "add" ? mode.accountIds.join() : ""}`}
          mode={mode}
          accounts={accounts}
          gyms={gyms}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
/** A time as the date and time boxes show it, in the viewer's time zone. */
function localParts(date: Date) {
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

/** A list of names: "Ash", "Ash and Misty", "Ash, Misty and Brock". */
function nameList(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function GymForm({
  mode,
  accounts,
  gyms,
  onClose,
}: {
  mode: GymDialogMode;
  accounts: Account[];
  gyms: Gym[];
  onClose: () => void;
}) {
  const id = useId();
  const editing = mode.kind === "edit" ? mode.gym : null;
  const targetIds = editing ? [editing.accountId] : mode.kind === "add" ? mode.accountIds : [];
  const [location, setLocation] = useState(
    editing ? formatCoordinates(editing.latitude, editing.longitude) : "",
  );
  const [name, setName] = useState(editing?.name ?? "");
  const [when, setWhen] = useState(localParts(editing ? new Date(editing.addedAt) : new Date()));
  const [copyFrom, setCopyFrom] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; when?: string; form?: string }>({});
  const [add, adding] = useMutation(AddGymMutation);
  const [update, updating] = useMutation(UpdateGymMutation);
  const busy = adding.loading || updating.loading;
  const failure = adding.error ?? updating.error;

  const nameOf = new Map(accounts.map((a) => [a.id, a.name]));
  const parsed = parseGymLocation(location);
  const key = parsed.ok ? gymKey(parsed.latitude, parsed.longitude) : null;

  // Which of the accounts would skip this gym: they have it already, or have the most they can.
  const others = gyms.filter((g) => g.id !== editing?.id);
  const hasIt = key
    ? targetIds.filter((a) =>
        others.some((g) => g.accountId === a && gymKey(g.latitude, g.longitude) === key),
      )
    : [];
  const full = editing
    ? []
    : targetIds.filter(
        (a) => !hasIt.includes(a) && others.filter((g) => g.accountId === a).length >= GYMS_MAX,
      );
  const addTo = targetIds.filter((a) => !hasIt.includes(a) && !full.includes(a));

  // Copy From: each gym on the page once (by its coordinates), with the accounts that have it.
  const copyOptions = (() => {
    const byKey = new Map<string, { gym: Gym; names: string[] }>();
    for (const g of gyms) {
      const k = gymKey(g.latitude, g.longitude);
      const entry = byKey.get(k) ?? { gym: g, names: [] };
      if (!entry.gym.name && g.name) entry.gym = g;
      entry.names.push(nameOf.get(g.accountId) ?? "");
      byKey.set(k, entry);
    }
    return [...byKey.entries()]
      .map(([k, { gym, names }]) => ({
        key: k,
        gym,
        label:
          `${gym.name ? `${gym.name} · ` : ""}${formatCoordinates(gym.latitude, gym.longitude)}` +
          ` (${names.filter(Boolean).join(", ")})`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  })();

  function changeLocation(value: string) {
    setLocation(value);
    setCopyFrom("");
    const next = parseGymLocation(value);
    // A Maps link to a place names it: use that if no name has been written.
    if (next.ok && next.name && !name.trim()) setName(next.name);
  }

  function pickCopy(k: string) {
    setCopyFrom(k);
    const option = copyOptions.find((o) => o.key === k);
    if (!option) return;
    setLocation(formatCoordinates(option.gym.latitude, option.gym.longitude));
    setName(option.gym.name);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const n = gymNameSchema.safeParse(name);
    const local = new Date(`${when.date}T${when.time || "00:00"}`);
    const at = Number.isNaN(local.getTime())
      ? null
      : gymAddedAtSchema.safeParse(local.toISOString());
    const next = {
      name: n.success ? undefined : n.error.issues[0]?.message,
      when: !when.date
        ? "Pick a date"
        : !at || !at.success
          ? (at?.error.issues[0]?.message ?? "Pick a date and a time")
          : undefined,
      form:
        parsed.ok && addTo.length === 0
          ? hasIt.length > 0
            ? `${nameList(hasIt.map((a) => nameOf.get(a) ?? ""))} already ${
                hasIt.length === 1 ? "has" : "have"
              } this gym`
            : `${nameList(full.map((a) => nameOf.get(a) ?? ""))} already ${
                full.length === 1 ? "has" : "have"
              } ${GYMS_MAX} gyms`
          : undefined,
    };
    setErrors(next);
    if (!parsed.ok || !n.success || next.when || next.form) return;
    const input = {
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      name: n.data,
      addedAt: local.toISOString(),
    };
    try {
      if (editing) await update({ variables: { id: editing.id, input } });
      else await add({ variables: { accountIds: addTo, input } });
      onClose();
    } catch {
      // Shown from `failure`.
    }
  }

  const skipped = [
    ...(hasIt.length && addTo.length
      ? [
          `${nameList(hasIt.map((a) => nameOf.get(a) ?? ""))} already ${
            hasIt.length === 1 ? "has" : "have"
          } it and will be skipped.`,
        ]
      : []),
    ...(full.length && addTo.length
      ? [
          `${nameList(full.map((a) => nameOf.get(a) ?? ""))} already ${
            full.length === 1 ? "has" : "have"
          } ${GYMS_MAX} gyms and will be skipped.`,
        ]
      : []),
  ];
  const fieldClass =
    "border-border bg-field rounded-lg border px-3 py-2.5 text-base outline-none focus:border-brand-text focus:ring-brand/30 focus:ring-2 sm:text-sm";
  const locationNote = !location.trim() ? (
    "Decimal coordinates, or a Google Maps link from the browser's address bar."
  ) : parsed.ok ? (
    <>Coordinates: {formatCoordinates(parsed.latitude, parsed.longitude)}</>
  ) : (
    <span className="text-danger-text">{parsed.error}</span>
  );

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure.message}</Alert>}
      {errors.form && <Alert tone="error">{errors.form}</Alert>}
      {mode.kind === "add" && targetIds.length > 1 && (
        <p className="text-muted text-sm">
          Adds it to each of the {targetIds.length} accounts in {mode.target}.
        </p>
      )}
      {editing && (
        <p className="text-muted text-sm">On {nameOf.get(editing.accountId) ?? "this account"}.</p>
      )}

      {!editing && copyOptions.length > 0 && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-copy`} className="text-sm font-medium">
            Copy From
          </label>
          <select
            id={`${id}-copy`}
            value={copyFrom}
            onChange={(e) => pickCopy(e.target.value)}
            // A select is as wide as its longest option unless told otherwise.
            className={`${fieldClass} w-full min-w-0 truncate`}
          >
            <option value="">A gym on another account (optional)</option>
            {copyOptions.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-location`} className="text-sm font-medium">
          Coordinates or Google Maps Link
        </label>
        <input
          id={`${id}-location`}
          value={location}
          onChange={(e) => changeLocation(e.target.value)}
          placeholder="43.6532, -79.3832"
          autoComplete="off"
          aria-invalid={submitted && !parsed.ok}
          aria-describedby={`${id}-location-note`}
          className={fieldClass}
        />
        <p id={`${id}-location-note`} className="text-muted text-xs break-words">
          {submitted && !location.trim() ? (
            <span className="text-danger-text">Enter coordinates or a Google Maps link</span>
          ) : (
            locationNote
          )}
        </p>
      </div>

      <TextField
        label="Gym Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={GYM_NAME_MAX}
        placeholder="Optional"
        autoComplete="off"
        help={errors.name && <span className="text-danger-text">{errors.name}</span>}
      />

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">Date Added</legend>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Date Added"
            value={when.date}
            onChange={(e) => setWhen((w) => ({ ...w, date: e.target.value }))}
            className={fieldClass}
          />
          <input
            type="time"
            aria-label="Time Added"
            value={when.time}
            onChange={(e) => setWhen((w) => ({ ...w, time: e.target.value }))}
            className={fieldClass}
          />
          <button
            type="button"
            onClick={() => setWhen(localParts(new Date()))}
            className="text-brand-text text-xs underline hover:decoration-2"
          >
            Now
          </button>
        </div>
        {errors.when && <p className="text-danger-text text-xs">{errors.when}</p>}
      </fieldset>

      {skipped.map((s) => (
        <p key={s} className="text-muted text-sm">
          {s}
        </p>
      ))}
    </form>
  );
}
