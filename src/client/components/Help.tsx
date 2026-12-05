"use client";

import { useState, type ReactNode } from "react";
import type { HelpTopic } from "../help/parts";
import { Dialog } from "./Dialog";
import { button } from "./ui";

// A small round "?" that opens "About <topic>". Named just "Help" for screen readers and tests:
// Playwright matches names by substring, so "About Add Account" would also match lookups of the
// "Add Account" button. It sits beside the page heading or dialog title, never inside it, so
// their names don't change.
const HELP_BUTTON =
  "grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border border-muted " +
  "text-muted text-sm leading-none font-semibold transition " +
  "hover:scale-110 hover:border-blue-text hover:bg-celadon-blue hover:text-on-blue " +
  "focus-visible:border-blue-text focus-visible:bg-celadon-blue focus-visible:text-on-blue " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-text";

/** The "?" and the dialog it opens. Inside another dialog, the help opens on top of it. */
export function HelpButton({ help, className = "" }: { help: HelpTopic; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Help"
        title="Help"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`${HELP_BUTTON} ${className}`}
      >
        <span aria-hidden>?</span>
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`About ${help.title}`}
        wide
        actions={
          <button type="button" className={button.cancel} onClick={() => setOpen(false)}>
            Exit
          </button>
        }
      >
        <div className="text-foreground flex flex-col gap-5 text-sm leading-relaxed">
          {help.body}
        </div>
      </Dialog>
    </>
  );
}

/** A page's heading block with its "?" pinned top-right, however the heading wraps. */
export function HeadingRow({ help, children }: { help: HelpTopic; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      <HelpButton help={help} className="mt-1" />
    </div>
  );
}
