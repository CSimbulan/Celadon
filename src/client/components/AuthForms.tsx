"use client";

import { X } from "lucide-react";
import { useActionState, useState } from "react";
import {
  forgotPasswordAction,
  resendVerificationAction,
  resetPasswordAction,
  savePasswordAction,
  signInWithPassword,
  signUpAction,
  updateNameAction,
} from "@/app/auth-actions";
import type { FormState } from "@/app/form-data";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

function Feedback({ state }: { state: FormState }) {
  if (state?.error) return <Alert tone="error">{state.error}</Alert>;
  if (state?.message) return <Alert tone="success">{state.message}</Alert>;
  return null;
}

const PASSWORD_HELP = "At least 8 characters.";

/** Email and password, for the sign-in page. */
export function PasswordSignInForm({ next }: { next?: string | null }) {
  const [state, action, pending] = useActionState(signInWithPassword, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      {next && <input type="hidden" name="next" value={next} />}
      <Feedback state={state} />
      <TextField
        name="email"
        defaultValue={state?.values?.email}
        type="email"
        label="Email"
        autoComplete="email"
        required
      />
      <TextField
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
      />
      <button type="submit" className={button.brand} disabled={pending}>
        Sign In
      </button>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Feedback state={state} />
      <TextField
        name="name"
        label="Name"
        defaultValue={state?.values?.name}
        autoComplete="name"
        required
      />
      <TextField
        name="email"
        defaultValue={state?.values?.email}
        type="email"
        label="Email"
        autoComplete="email"
        required
      />
      <TextField
        name="password"
        type="password"
        label="Password"
        autoComplete="new-password"
        help={PASSWORD_HELP}
        minLength={8}
        maxLength={128}
        required
      />
      <button type="submit" className={button.brand} disabled={pending}>
        Create Account
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Feedback state={state} />
      <TextField
        name="email"
        defaultValue={state?.values?.email}
        type="email"
        label="Email"
        autoComplete="email"
        required
      />
      <button type="submit" className={button.brand} disabled={pending}>
        Send Link
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction.bind(null, token), null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Feedback state={state} />
      <TextField
        name="password"
        type="password"
        label="New Password"
        autoComplete="new-password"
        help={PASSWORD_HELP}
        minLength={8}
        maxLength={128}
        required
        autoFocus
      />
      <button type="submit" className={button.brand} disabled={pending}>
        Reset Password
      </button>
    </form>
  );
}

/** The Settings page's password form: change it (with the current one) or set a first one. */
export function SavePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState(savePasswordAction, null);
  return (
    <form action={action} className="flex max-w-sm flex-col gap-3">
      <Feedback state={state} />
      {hasPassword && (
        <TextField
          name="current"
          type="password"
          label="Current Password"
          autoComplete="current-password"
          required
        />
      )}
      <TextField
        name="password"
        type="password"
        label="New Password"
        autoComplete="new-password"
        help={`${PASSWORD_HELP} Signs you out on your other devices.`}
        minLength={8}
        maxLength={128}
        required
      />
      <button type="submit" className={`${button.save} self-start`} disabled={pending}>
        {hasPassword ? "Change Password" : "Set Password"}
      </button>
    </form>
  );
}

/** The Settings page's name field. */
export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateNameAction, null);
  return (
    <form action={action} className="flex max-w-sm flex-col gap-3">
      <Feedback state={state} />
      <TextField
        name="name"
        label="Name"
        defaultValue={state?.values?.name ?? name}
        autoComplete="name"
        required
      />
      <button type="submit" className={`${button.save} self-start`} disabled={pending}>
        Save Name
      </button>
    </form>
  );
}

/** Shown to signed-in people whose email isn't confirmed yet, under the top bar. */
export function ConfirmEmailBanner({ email }: { email: string }) {
  const [state, action, pending] = useActionState(resendVerificationAction, null);
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
    >
      <p className="flex-1">
        {state?.error ?? state?.message ?? `Confirm your email: we sent a link to ${email}.`}
      </p>
      <form action={action}>
        <button
          type="submit"
          disabled={pending}
          className="rounded px-2 py-1 font-semibold hover:bg-black/5 dark:hover:bg-white/10"
        >
          Resend
        </button>
      </form>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setDismissed(true)}
        className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  );
}
