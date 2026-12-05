// Small shared pieces of UI: button styles, text fields and alerts. Every button's text keeps at
// least 4.5:1 contrast (see src/brand.ts and its test).

import type { ReactNode } from "react";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold " +
  "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

/** Button classes by role. Dialogs: save/create is `save`, cancel/exit is `cancel`. */
export const button = {
  /** The main action on a signed-out page (Sign In, Create Account). */
  brand: `${BASE} bg-brand text-on-brand hover:bg-brand-hover focus-visible:outline-brand-text`,
  /** Save or create, in dialogs and settings forms. */
  save: `${BASE} border border-blue-text/40 bg-celadon-blue text-on-blue hover:bg-celadon-blue-hover focus-visible:outline-blue-text`,
  /** Cancel or exit. */
  cancel:
    `${BASE} border border-blue-text text-blue-text hover:bg-celadon-blue/20 ` +
    "focus-visible:outline-blue-text",
  /** A destructive confirm, labelled just "Delete". */
  danger: `${BASE} bg-red-700 text-white hover:bg-red-800 focus-visible:outline-red-700`,
  /** A plain bordered button (Continue with Google, Sign In (Dev)). */
  neutral:
    `${BASE} border border-border bg-surface text-foreground hover:bg-black/5 ` +
    "focus-visible:outline-foreground dark:hover:bg-white/5",
} as const;

const ALERT = {
  error:
    "border-red-300 bg-red-100 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100",
  success:
    "border-green-300 bg-green-100 text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-100",
  warning:
    "border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100",
} as const;

export function Alert({
  tone,
  children,
  className,
}: {
  tone: keyof typeof ALERT;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm ${ALERT[tone]} ${className ?? ""}`}
    >
      {children}
    </div>
  );
}

/** A multi-line text box, styled like TextField. */
export const textareaClass =
  "border-border bg-field focus:border-brand-text focus:ring-brand/30 w-full rounded-lg border px-3 py-2 text-base outline-none focus:ring-2 sm:text-sm";

/** A native dropdown on a white field, sized for inline use. */
export const selectClass =
  "border-border bg-field focus:border-brand-text focus:ring-brand/30 rounded-lg border px-2 py-1.5 text-sm outline-none focus:ring-2";

/** "120 / 500" under a text box, in red once it's full. `id` is for aria-describedby. */
export function CharCount({ id, length, max }: { id: string; length: number; max: number }) {
  const full = length >= max;
  return (
    <p
      id={id}
      className={`-mt-1 text-right text-xs tabular-nums ${full ? "text-danger-text font-semibold" : "text-muted"}`}
    >
      {length.toLocaleString("en")} / {max.toLocaleString("en")}
      {full && " (limit reached)"}
    </p>
  );
}

/** "or" (or another word) between two groups, with a line either side. */
export function Divider({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted flex items-center gap-3 text-xs">
      <span className="bg-border h-px flex-1" />
      {children}
      <span className="bg-border h-px flex-1" />
    </div>
  );
}

/**
 * The celadon gradient: a thin bar going deep green → celadon blue → gold (first seen along the top
 * of the sign-in card). Decorative.
 */
export function CeladonGradient({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`from-brand via-celadon-blue to-gold h-1.5 shrink-0 bg-linear-to-r ${className}`}
    />
  );
}
