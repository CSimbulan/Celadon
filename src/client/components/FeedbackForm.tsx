"use client";

import { useActionState, useId, useState, useSyncExternalStore } from "react";
import { sendFeedbackAction } from "@/app/feedback-actions";
import type { FormState } from "@/app/form-data";
import { useTheme } from "@/client/theme";
import {
  FEEDBACK_AREAS,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_STEPS_MAX,
  FEEDBACK_SUBJECT_MAX,
  FEEDBACK_TYPE_LABELS,
  FEEDBACK_TYPES,
  type FeedbackType,
} from "@/lib/feedback";
import { HoneypotField } from "./HoneypotField";
import { TextField } from "./TextField";
import { Alert, button, CharCount, textareaClass } from "./ui";

/** The window's size and whether the device prefers dark, kept current (empty on the server). */
function subscribe(onChange: () => void) {
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("resize", onChange);
  dark.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
    dark.removeEventListener("change", onChange);
  };
}
const deviceSnapshot = () =>
  `${window.innerWidth}×${window.innerHeight}|${window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"}`;
const userAgentSnapshot = () => navigator.userAgent;
const noSubscription = () => () => {};
const onServer = () => "";

/** The technical details sent with the form, as hidden fields. */
function Diagnostics({ from }: { from: string | null }) {
  const [theme] = useTheme();
  const device = useSyncExternalStore(subscribe, deviceSnapshot, onServer);
  const userAgent = useSyncExternalStore(noSubscription, userAgentSnapshot, onServer);
  const [viewport = "", prefers = ""] = device.split("|");
  return (
    <>
      <input type="hidden" name="userAgent" value={userAgent} />
      <input type="hidden" name="viewport" value={viewport} />
      <input
        type="hidden"
        name="theme"
        value={theme === "system" && prefers ? `system (${prefers})` : theme}
      />
      <input type="hidden" name="from" value={from ?? ""} />
    </>
  );
}

/** The fields, set up from `values` (what was typed, after an error) or their defaults. */
function Fields({
  values,
  defaultArea,
  email,
}: {
  values: Record<string, string> | undefined;
  defaultArea: string;
  email: string;
}) {
  const id = useId();
  const [type, setType] = useState<FeedbackType>(
    FEEDBACK_TYPES.find((t) => t === values?.type) ?? "BUG",
  );
  const [subject, setSubject] = useState(values?.subject ?? "");
  const [message, setMessage] = useState(values?.message ?? "");
  const [steps, setSteps] = useState(values?.steps ?? "");
  return (
    <>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">Type</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {FEEDBACK_TYPES.map((option) => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="type"
                value={option}
                checked={type === option}
                onChange={() => setType(option)}
                className="size-4"
              />
              {FEEDBACK_TYPE_LABELS[option]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-area`} className="text-sm font-medium">
          Area
        </label>
        <select
          id={`${id}-area`}
          name="area"
          defaultValue={values?.area ?? defaultArea}
          className="border-border bg-field focus:border-brand-text focus:ring-brand/30 rounded-lg border px-3 py-2.5 text-base outline-none focus:ring-2 sm:max-w-xs sm:text-sm"
        >
          <option value="">Not sure</option>
          {FEEDBACK_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>

      <TextField
        name="subject"
        label="Subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        maxLength={FEEDBACK_SUBJECT_MAX}
        placeholder={
          type === "BUG" ? "e.g. Lucky Chart doesn't save on my phone" : "A few words about it"
        }
        required
      />

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-message`} className="text-sm font-medium">
          Message
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={6}
          maxLength={FEEDBACK_MESSAGE_MAX}
          placeholder={
            type === "BUG"
              ? "What happened, and what did you expect instead?"
              : "Tell us what you have in mind"
          }
          aria-describedby={`${id}-message-count`}
          required
          className={textareaClass}
        />
      </div>
      <CharCount id={`${id}-message-count`} length={message.length} max={FEEDBACK_MESSAGE_MAX} />

      {type === "BUG" && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-steps`} className="text-sm font-medium">
              Steps to Reproduce
            </label>
            <textarea
              id={`${id}-steps`}
              name="steps"
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              rows={4}
              maxLength={FEEDBACK_STEPS_MAX}
              placeholder={"1. Open the Lucky Chart\n2. Tick a pair\n3. Reload the page"}
              aria-describedby={`${id}-steps-help`}
              className={textareaClass}
            />
          </div>
          <p id={`${id}-steps-help`} className="text-muted -mt-1 text-xs">
            Optional. What you did, step by step, so we can make it happen too.
          </p>
        </>
      )}

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="allowReply"
          defaultChecked={values ? values.allowReply === "on" : true}
          className="mt-0.5 size-4 shrink-0"
        />
        <span className="min-w-0 break-words">You can reply to me at {email}</span>
      </label>
    </>
  );
}

/** /feedback: a bug report, idea or anything else, emailed to the contact address. */
export function FeedbackForm({
  email,
  from,
  defaultArea,
}: {
  email: string;
  from: string | null;
  defaultArea: string;
}) {
  const [state, action, pending] = useActionState(sendFeedbackAction, null);
  // Each answer from the server sets the fields up afresh: empty after a send, refilled with what
  // was typed after an error (React clears a form's own fields after its action either way).
  const [seen, setSeen] = useState<FormState>(state);
  const [round, setRound] = useState(0);
  if (state !== seen) {
    setSeen(state);
    setRound(round + 1);
  }
  return (
    <form action={action} className="relative flex flex-col gap-4">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.message && <Alert tone="success">{state.message}</Alert>}
      <Fields key={round} values={state?.values} defaultArea={defaultArea} email={email} />
      <Diagnostics from={from} />
      <HoneypotField />
      <p className="text-muted text-xs">
        Included automatically: your browser and device, screen size, theme, the page you came from
        and the app version.
      </p>
      <button type="submit" className={`${button.save} self-start`} disabled={pending}>
        {pending ? "Sending" : "Send Feedback"}
      </button>
    </form>
  );
}
