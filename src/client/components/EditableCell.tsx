"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A spreadsheet-style cell: shows its value as a button; clicking it (or Enter on it) turns it
 * into an input. Enter or leaving the cell saves, Escape cancels. A value that `validate` rejects
 * stays open with the problem shown under it.
 */
export function EditableCell({
  label,
  value,
  display,
  validate,
  onSave,
  numeric,
  maxLength,
  placeholder,
  hint,
}: {
  /** What the cell is, for screen readers ("Raid passes for Ash"). */
  label: string;
  /** The value as text, to start editing from. */
  value: string;
  /** How it's shown when not editing (defaults to `value`). */
  display?: ReactNode;
  /** The problem with a typed value, or null when it can be saved. */
  validate: (text: string) => string | null;
  onSave: (text: string) => void;
  numeric?: boolean;
  maxLength?: number;
  placeholder?: string;
  /** Tooltip text, worked out when the pointer or focus reaches the cell (so "3 minutes ago"
   * is current, and the server and browser render the same). */
  hint?: () => string;
}) {
  const [editing, setEditing] = useState(false);
  const [hintText, setHintText] = useState<string | undefined>(undefined);
  const showHint = hint ? () => setHintText(hint()) : undefined;
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const cell = useRef<HTMLButtonElement>(null);
  // Leaving by Escape or Enter shouldn't also count as leaving by blur.
  const settled = useRef(false);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  function start() {
    settled.current = false;
    setDraft(value);
    setError(null);
    setEditing(true);
  }

  function stop(refocus: boolean) {
    settled.current = true;
    setEditing(false);
    setError(null);
    if (refocus) requestAnimationFrame(() => cell.current?.focus());
  }

  /** Save if changed and valid. Returns whether the cell can close. */
  function commit(): boolean {
    if (draft.trim() === value.trim()) return true;
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      return false;
    }
    onSave(draft);
    return true;
  }

  if (!editing) {
    return (
      <button
        ref={cell}
        type="button"
        onClick={start}
        onPointerEnter={showHint}
        // Also on move: after a save the pointer is often already over the cell.
        onPointerMove={showHint}
        onFocus={showHint}
        title={hint ? hintText : undefined}
        aria-label={`${label}: ${value || "empty"}. Edit`}
        className={
          "hover:border-border focus-visible:border-brand-text -mx-1 block w-[calc(100%+0.5rem)] min-w-0 truncate rounded-md border border-transparent px-1 py-1 outline-none " +
          (numeric ? "text-right tabular-nums" : "text-left")
        }
      >
        {display ?? value}
        {!value && !display && <span className="text-muted">{placeholder ?? "—"}</span>}
      </button>
    );
  }

  const errorId = `${label.replace(/\W+/g, "-")}-error`;
  return (
    <div className="relative">
      <input
        ref={input}
        autoFocus
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        value={draft}
        maxLength={maxLength}
        placeholder={placeholder}
        inputMode={numeric ? "numeric" : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          if (error) setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (commit()) stop(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            stop(true);
          }
        }}
        onBlur={() => {
          if (settled.current) return;
          if (commit()) stop(false);
        }}
        className={
          "bg-field -mx-1 w-[calc(100%+0.5rem)] min-w-16 rounded-md border px-1 py-1 outline-none focus:ring-2 " +
          (numeric ? "text-right tabular-nums " : "") +
          (error ? "border-red-600 focus:ring-red-600/30" : "border-brand-text focus:ring-brand/30")
        }
      />
      {error && (
        <p
          id={errorId}
          role="alert"
          // In the flow (not floating): the table scrolls sideways, which would clip a popup.
          className="mt-1 max-w-48 min-w-28 text-left text-xs font-medium whitespace-normal text-danger-text"
        >
          {error}
        </p>
      )}
    </div>
  );
}
