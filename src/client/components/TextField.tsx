"use client";

import { useId, type ComponentProps, type ReactNode } from "react";

/** A labelled text input with optional help text under it. */
export function TextField({
  label,
  help,
  className,
  ...input
}: { label: string; help?: ReactNode } & ComponentProps<"input">) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className ?? ""}`}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        className={
          "border-border bg-field rounded-lg border px-3 py-2.5 text-base outline-none " +
          "focus:border-brand-text focus:ring-brand/30 focus:ring-2 sm:text-sm"
        }
        {...input}
      />
      {help && (
        <p id={`${id}-help`} className="text-muted text-xs">
          {help}
        </p>
      )}
    </div>
  );
}
