"use client";

import { useState } from "react";

/**
 * An account's name in a table's row header, which opens its notes for the page (in place of a
 * separate note button, so the name column can be narrower). Open notes show as a small gold
 * circle with their count on the name's top right corner. The name ends in "…" when it doesn't
 * fit; the hover text has it whole, plus `hint` (worked out on hover, so it's never stale).
 */
export function NotesName({
  name,
  open,
  label,
  onOpen,
  hint,
  className = "",
}: {
  name: string;
  /** How many of the account's notes for this page are open. */
  open: number;
  /** The page's word for its notes, as in "Medal notes for Ash". */
  label: string;
  onOpen: () => void;
  hint?: () => string;
  className?: string;
}) {
  const [title, setTitle] = useState(name);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`${label} notes for ${name}${open ? ` (${open} open)` : ""}`}
      title={title}
      onMouseEnter={() => setTitle(hint ? `${name}\n${hint()}` : name)}
      className={`relative min-w-0 max-w-full rounded-sm text-left hover:underline ${open > 0 ? "pr-4" : ""} ${className}`}
    >
      <span className="block truncate">{name}</span>
      {open > 0 && (
        <span
          aria-hidden
          className="bg-gold text-on-gold pointer-events-none absolute -top-1.5 right-0 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] leading-none font-semibold tabular-nums"
        >
          {open}
        </span>
      )}
    </button>
  );
}
