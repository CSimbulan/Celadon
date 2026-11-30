// Small shared pieces of UI: button styles, text fields and alerts. Every color behind white text
// keeps at least 4.5:1 contrast.

import type { ReactNode } from "react";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold " +
  "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

/** Button classes by role. Dialogs: save/create is `save`, cancel/exit is `cancel`. */
export const button = {
  /** The main action on a signed-out page (Sign In, Create Account). */
  brand: `${BASE} bg-brand text-white hover:bg-brand-hover focus-visible:outline-brand`,
  /** Save or create, in dialogs and settings forms. */
  save: `${BASE} bg-blue-600 text-white hover:bg-blue-700 focus-visible:outline-blue-600`,
  /** Cancel or exit. */
  cancel:
    `${BASE} border border-blue-600 text-blue-700 hover:bg-blue-50 focus-visible:outline-blue-600 ` +
    "dark:border-blue-400 dark:text-blue-300 dark:hover:bg-blue-950",
  /** A destructive confirm, labelled just "Delete". */
  danger: `${BASE} bg-red-700 text-white hover:bg-red-800 focus-visible:outline-red-700`,
  /** A plain bordered button (Continue with Google, Sign In (Dev)). */
  neutral:
    `${BASE} border border-border bg-surface text-foreground hover:bg-black/5 ` +
    "focus-visible:outline-foreground dark:hover:bg-white/5",
} as const;

const ALERT = {
  error:
    "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100",
  success:
    "border-green-300 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-100",
  warning:
    "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100",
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
