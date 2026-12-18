"use client";

// Pieces for a table that scrolls both ways inside its own box, with a pinned header row and
// account column (Battle Parties, Medals, Wishlist).

import { useEffect, useState, type RefObject } from "react";

/**
 * The account column's right edge: a 1px line drawn as an inset shadow, because a sticky cell's own
 * border is left behind when the table scrolls (border-collapse).
 */
export const NAME_DIVIDER = "shadow-[inset_-1px_0_0_var(--border)]";

/** The header row's bottom line, drawn the same way so it stays with the pinned header. */
export const HEADER_DIVIDER = "shadow-[inset_0_-1px_0_var(--border)]";

/**
 * A pinned header cell's left column line plus the header's bottom line, both inset shadows: a
 * collapsed border stays behind when the header is pinned, letting the rows show through.
 */
export const HEADER_COLUMN_LINE =
  "shadow-[inset_1px_0_0_var(--border),inset_0_-1px_0_var(--border)]";

/** The top-left corner cell: both lines (right and bottom). */
export const CORNER_DIVIDER = "shadow-[inset_-1px_-1px_0_var(--border)]";

/**
 * A column pinned on the right (Medals' Platinum count): its left line. Inside a group's box the
 * box's right edge is drawn on the same cell, so the line goes in `--cell-line` for it to keep.
 */
export const RIGHT_COLUMN_DIVIDER =
  "shadow-[inset_1px_0_0_var(--border)] [--cell-line:inset_1px_0_0_var(--border)]";

/** That column's header cell: its left line and the header's bottom line. */
export const RIGHT_CORNER_DIVIDER = "shadow-[inset_1px_-1px_0_var(--border)]";

/**
 * A hovered header's light blue (--highlight), laid over the surface color so it stays solid: the
 * pinned headers sit over cells scrolling under them, and dark mode's highlight is see-through.
 */
export const HEADER_HIGHLIGHT =
  "[background:linear-gradient(var(--highlight),var(--highlight)),var(--surface)]";

/**
 * The tallest the table's scrolling box can be and still end on screen when the page is at the
 * top: the window height less where the box starts (and a little room), at least 320px. Measured
 * again when the window or anything above the box changes size (the controls wrap, say).
 */
export function useFitHeight(
  box: RefObject<HTMLElement | null>,
  active: boolean,
): number | undefined {
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = box.current;
    if (!active || !el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(320, Math.floor(window.innerHeight - top - 24)));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, [box, active]);
  return height;
}
