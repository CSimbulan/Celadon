// Home's "Currently Working On" section: the owner's boards, each holding the notes pinned to it
// (in the order they were dragged into) and, when the board has a filter, the other open notes
// that match it. A pinned note is on exactly one board; done notes are never pinned.

import { z } from "zod";
import { cleanName } from "./names";
import { compareNotes, NOTE_TABS, type NotePriority, type NoteTab } from "./notes";

/** The most boards one owner can have. */
export const WORKING_ON_BOARD_LIMIT = 12;
export const BOARD_NAME_MAX = 30;
/** The board every owner starts with, where the pin button puts notes until boards are moved. */
export const DEFAULT_BOARD_NAME = "Pinned";

export const boardNameSchema = z
  .string()
  .overwrite(cleanName)
  .min(1, "Name the board")
  .max(BOARD_NAME_MAX, `Use at most ${BOARD_NAME_MAX} characters`);

const unique = <T>(list: T[]) => [...new Set(list)];

/** What createWorkingOnBoard / updateWorkingOnBoard accept (ids are checked as the owner's). */
export const boardInputSchema = z.object({
  name: boardNameSchema,
  tagIds: z.array(z.string()).max(50).transform(unique),
  tabs: z.array(z.enum(NOTE_TABS)).transform(unique),
  accountIds: z.array(z.string()).max(500).transform(unique),
  highOnly: z.boolean(),
});
export type BoardInput = z.input<typeof boardInputSchema>;

export type BoardFilter = {
  tagIds: readonly string[];
  tabs: readonly NoteTab[];
  accountIds: readonly string[];
  highOnly: boolean;
};

export type Board = BoardFilter & { id: string; name: string };

/** Whether a board fills itself with matching notes (any filter set), or holds only pins. */
export const hasFilter = (b: BoardFilter) =>
  b.tagIds.length > 0 || b.tabs.length > 0 || b.accountIds.length > 0 || b.highOnly;

type BoardNote = {
  id: string;
  accountId: string;
  tab: NoteTab;
  priority: NotePriority;
  done: boolean;
  createdAt: string | Date;
  dueAt?: string | Date | null;
  tags: readonly { id: string }[];
  pinBoardId?: string | null;
  pinPosition?: string | null;
};

/**
 * Whether an open note fits a board's filter: every part that's set must match (a part with
 * several values matches any of them). A board with no filter matches nothing.
 */
export function matchesBoard(note: BoardNote, board: BoardFilter): boolean {
  if (note.done || !hasFilter(board)) return false;
  if (board.tagIds.length > 0 && !note.tags.some((t) => board.tagIds.includes(t.id))) return false;
  if (board.tabs.length > 0 && !board.tabs.includes(note.tab)) return false;
  if (board.accountIds.length > 0 && !board.accountIds.includes(note.accountId)) return false;
  if (board.highOnly && note.priority !== "HIGH") return false;
  return true;
}

export type BoardWithNotes<B extends Board, N extends BoardNote> = {
  board: B;
  /** Pinned here, in the owner's order. */
  pinned: N[];
  /** Open notes pinned nowhere that fit the filter, in the usual note order. */
  matches: N[];
};

/**
 * Each board with its notes. A note pinned to a board that no longer exists counts as on the
 * first one (deleting a board moves its notes, so this is only a safety net).
 */
export function boardsWithNotes<B extends Board, N extends BoardNote>(
  boards: readonly B[],
  notes: readonly N[],
): BoardWithNotes<B, N>[] {
  const ids = new Set(boards.map((b) => b.id));
  const boardOf = (n: N) =>
    n.pinBoardId && ids.has(n.pinBoardId) ? n.pinBoardId : (boards[0]?.id ?? null);
  const pinned = notes.filter((n) => n.pinBoardId && !n.done);
  const open = notes.filter((n) => !n.pinBoardId && !n.done);
  return boards.map((board) => ({
    board,
    pinned: pinned
      .filter((n) => boardOf(n) === board.id)
      .sort((a, b) => {
        const x = a.pinPosition ?? "";
        const y = b.pinPosition ?? "";
        return x < y ? -1 : x > y ? 1 : 0;
      }),
    matches: open.filter((n) => matchesBoard(n, board)).sort(compareNotes),
  }));
}

/**
 * Where a note dropped at `index` of a board's list (pinned notes first, then matches, without the
 * dragged note) goes among the board's pinned notes: the pinned note just above it and just below.
 */
export function pinNeighbours(
  list: readonly { id: string; pinned: boolean }[],
  index: number,
): { beforeId: string | null; afterId: string | null } {
  const above = list.slice(0, index).filter((n) => n.pinned);
  const below = list.slice(index).filter((n) => n.pinned);
  return { beforeId: above.at(-1)?.id ?? null, afterId: below[0]?.id ?? null };
}
