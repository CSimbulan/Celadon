"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { button } from "./ui";

/**
 * Keeps Undo from racing the removal it undoes. Pressing Undo while the delete is still on its
 * way to the server used to put the item back before the delete's answer arrived; that answer
 * (the list without the item) then replaced the list and the item vanished again. Pass the
 * delete to `removing` (resolving true once deleted, false if it failed); Undo calls
 * `afterRemoved` to put the item back only once the delete is done, and not at all if it failed
 * (the item is still there).
 */
export function useUndoAfterRemove() {
  const pending = useRef<Promise<boolean>>(Promise.resolve(true));
  return {
    removing(deleted: Promise<boolean>) {
      pending.current = deleted;
    },
    afterRemoved(putBack: () => void) {
      void pending.current.then((deleted) => {
        if (deleted) putBack();
      });
    },
  };
}

/** How long the Undo bar stays after removing something. */
export const UNDO_MS = 8000;

/**
 * The bar at the bottom of the screen after something is removed: what was removed and an Undo
 * button. Shown while `open`; `onExpire` is called after UNDO_MS (or when Undo is pressed, via
 * the page's `onUndo`). `resetKey` restarts the timer when another thing is removed.
 */
export function UndoBar({
  open,
  resetKey,
  onUndo,
  onExpire,
  children,
}: {
  open: boolean;
  resetKey?: unknown;
  onUndo: () => void;
  onExpire: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(onExpire, UNDO_MS);
    return () => clearTimeout(timer);
    // onExpire is a fresh function each render; the timer follows only what was removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resetKey]);
  if (!open) return null;
  return (
    <div
      role="status"
      className="border-border bg-surface fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border px-4 py-2.5 text-sm shadow-lg"
    >
      <span className="min-w-0 flex-1">{children}</span>
      <button type="button" className={button.save} onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}
