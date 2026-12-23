// Small shared pieces of UI: button styles, text fields and alerts. Every button's text keeps at
// least 4.5:1 contrast (see src/brand.ts and its test).

import type { ReactNode } from "react";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold " +
  "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Under the mouse, a blue outlined button fills lighter than Save beside it. Dark themes take less:
 * their light blue text would fade into a stronger fill.
 */
export const OUTLINED_HOVER = "hover:bg-celadon-blue/50 dark:hover:bg-celadon-blue/20";

/** Button classes by role. Dialogs: save/create is `save`, cancel/exit is `cancel`. */
export const button = {
  /** The main action on a signed-out page (Sign In, Create Account). */
  brand: `${BASE} bg-brand text-on-brand hover:bg-brand-hover focus-visible:outline-brand-text`,
  /** Save or create, in dialogs and settings forms. */
  save: `${BASE} border border-blue-text/40 bg-celadon-blue text-on-blue hover:bg-celadon-blue-hover focus-visible:outline-blue-text`,
  /** Cancel or exit. */
  cancel:
    `${BASE} border border-blue-text text-blue-text ${OUTLINED_HOVER} ` +
    "focus-visible:outline-blue-text",
  /** A destructive confirm, labelled just "Delete". */
  danger: `${BASE} bg-red-700 text-white hover:bg-red-800 focus-visible:outline-red-700`,
  /** A plain bordered button (Continue with Google, Sign In (Dev)). */
  neutral:
    `${BASE} border border-border bg-surface text-foreground hover:bg-highlight ` +
    "focus-visible:outline-foreground",
} as const;

const ICON_HOVER =
  "cursor-pointer rounded-full transition-colors enabled:hover:bg-highlight enabled:hover:ring-1 " +
  "enabled:hover:ring-current/40 disabled:cursor-default disabled:opacity-30";
const ICON = `grid shrink-0 place-items-center ${ICON_HOVER}`;

/**
 * Icon-only buttons: round, and filled with the theme's highlight color under the mouse. The thin
 * ring shows the circle where that color is close to what's behind it (Sky's is white, as are its
 * text boxes). Add a size, like "size-8". On account and group headers, which have their own
 * colors, it's `headerButtonClass` (AccountCardShell) instead.
 */
export const iconButton = {
  plain:
    `${ICON} text-muted enabled:hover:text-foreground ` +
    "data-open:bg-highlight data-open:text-foreground",
  /** Its icon turns red: for removing or deleting. */
  danger: `${ICON} text-muted enabled:hover:text-danger-text`,
  /** Without a text color, for one that has its own. */
  bare: ICON,
  /** A notes button: a circle with just the icon, wider with a count beside it. Has its size. */
  notes:
    `inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 px-1.5 ${ICON_HOVER} ` +
    "text-muted enabled:hover:text-foreground",
} as const;

// Lighter than a pill that's on, with a darker border: in some themes --highlight is the same blue,
// so one that's off would look switched on under the mouse.
const PILL_HOVER =
  "hover:border-current/60 hover:bg-celadon-blue/60 hover:text-foreground dark:hover:bg-highlight";

/** Colors of a pill that's on or off (a filter, a tag). Add its shape and size. */
export const togglePill = {
  on: "border-blue-text/40 bg-celadon-blue text-on-blue hover:bg-celadon-blue-hover",
  /** On, where picking it again does nothing (one of a set of choices). */
  chosen: "border-blue-text/40 bg-celadon-blue text-on-blue",
  off: `border-border text-foreground ${PILL_HOVER}`,
  /** Off, with quieter text. */
  offMuted: `border-border text-muted ${PILL_HOVER}`,
} as const;

/** The same for what an account has (Unown, lucky friends), which is gold. */
export const goldToggle = {
  on: "border-gold bg-gold text-on-gold hover:brightness-110",
  off: "border-border text-muted hover:border-gold hover:bg-gold/25 hover:text-gold-text",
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
  "border-border bg-field focus:border-brand-text focus:ring-brand/30 enabled:hover:bg-highlight rounded-lg border px-2 py-1.5 text-sm transition-colors outline-none focus:ring-2";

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
