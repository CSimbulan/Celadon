"use client";

import { Dialog as HeadlessDialog, DialogPanel, DialogTitle } from "@headlessui/react";
import type { ReactNode } from "react";
import type { HelpTopic } from "../help/parts";
import { HelpButton } from "./Help";
import { button } from "./ui";

/**
 * A centered dialog (a sheet from the bottom on phones) with a title, content and an action row.
 * Headless UI traps focus and closes on Escape or a click outside, both through `onClose`.
 * `help` adds a "?" at the title's right; its dialog opens on top of this one (a nested Headless UI
 * dialog, so Escape or a click outside closes only the help).
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
  wide,
  help,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  wide?: boolean;
  help?: HelpTopic;
}) {
  return (
    <HeadlessDialog open={open} onClose={onClose} className="relative z-30">
      <div className="fixed inset-0 bg-black/40" aria-hidden />
      <div className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4">
        <DialogPanel
          className={
            "border-border bg-surface flex max-h-[92dvh] w-full flex-col rounded-t-2xl border shadow-xl sm:rounded-2xl " +
            (wide ? "sm:max-w-2xl" : "sm:max-w-md")
          }
        >
          <div className="flex items-start gap-3 px-5 pt-5">
            <DialogTitle className="min-w-0 flex-1 text-lg font-semibold">{title}</DialogTitle>
            {help && <HelpButton help={help} className="mt-0.5" />}
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {actions && (
            <div className="border-border flex flex-wrap justify-end gap-2 border-t px-5 py-3">
              {actions}
            </div>
          )}
        </DialogPanel>
      </div>
    </HeadlessDialog>
  );
}

/** "Delete X?" with a red Delete button and a Cancel button. */
export function ConfirmDelete({
  open,
  title,
  children,
  onCancel,
  onDelete,
  busy,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onCancel: () => void;
  onDelete: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={button.danger} onClick={onDelete} disabled={busy}>
            Delete
          </button>
        </>
      }
    >
      <div className="text-muted text-sm">{children}</div>
    </Dialog>
  );
}
