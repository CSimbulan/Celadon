"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/**
 * A small icon button that copies `text` to the clipboard, showing a check for a moment after.
 * `what` names it for screen readers ("Copy Ash's friend code").
 */
export function CopyButton({
  text,
  what,
  className = "text-muted hover:text-foreground grid size-7 shrink-0 place-items-center rounded-md",
  size = 14,
}: {
  text: string;
  what: string;
  className?: string;
  size?: number;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : `Copy ${what}`}
      title={copied ? "Copied" : "Copy"}
      onClick={() => {
        navigator.clipboard
          ?.writeText(text)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
          .catch(() => {});
      }}
      className={className}
    >
      {copied ? <Check size={size} aria-hidden /> : <Copy size={size} aria-hidden />}
    </button>
  );
}
