// Help sections that several pages share (search, Sort By, dragging, bulk accounts, filters,
// notes), so every page explains them the same way. Each takes the page's own specifics.

import { GripVertical, Menu, Star, StickyNote } from "lucide-react";
import type { ReactNode } from "react";
import { HelpList, HelpSection, InlineIcon, Ui } from "./parts";

/** The chip search box. `finds` says what typed text matches; `picks` how chips combine. */
export function SearchHelp({
  example,
  finds,
  picks,
  tags,
}: {
  /** The page's own example of combining words, as its hint under the box shows it. */
  example: string;
  finds: ReactNode;
  picks: ReactNode;
  /** The page's own tag suggestions, if it has any ("Shiny, Lucky…"). */
  tags?: string;
}) {
  return (
    <HelpSection title="Search">
      <p>
        Type in <Ui>Search</Ui> to narrow the page. Suggestions appear as you type: accounts (with
        their group), groups, teams{tags ? <>, tags ({tags})</> : null} and{" "}
        <Ui>Search for “your text”</Ui>. Picking one makes it a chip, and you can pick several.
      </p>
      <HelpList>
        <li>
          Text you type searches right away, without picking it. Capitals and accents don&apos;t
          matter (“pokemon” finds “Pokémon”).
        </li>
        <li>{finds}</li>
        <li>{picks}</li>
        <li>
          In one search, <Ui>,</Ui> means or, <Ui>&amp;</Ui> means and, and brackets group words:{" "}
          <Ui>{example}</Ui>. They&apos;re read left to right with neither first, so “ash, misty
          &amp; lucky” means (ash or misty) and lucky.
        </li>
        <li>
          Backspace in an empty box removes the last chip. The × on a chip removes it, and the × at
          the right of the box clears the whole search.
        </li>
        <li>The search isn&apos;t saved, and dragging is off while anything is searched.</li>
      </HelpList>
    </HelpSection>
  );
}

/** The Sort By dropdown on every page but Accounts. */
export function SortByHelp({
  label = "Sort By",
  own,
  ownDefault,
  count,
  countMeaning,
  shared,
}: {
  /** The dropdown's label, if not "Sort By" ("Sort Accounts By" on the Outbox). */
  label?: string;
  /** The page's own drag order ("Battle Order"). */
  own: string;
  /** Whether that order (rather than Same as Accounts) is the page's default. */
  ownDefault: boolean;
  /** The page's own count option ("Lucky Friends") and what it counts. */
  count: string;
  countMeaning: ReactNode;
  /** Pages that share this choice, if any. */
  shared?: ReactNode;
}) {
  return (
    <HelpSection title={label}>
      <p>
        <Ui>{label}</Ui> picks the order of the accounts on this page:
      </p>
      <HelpList>
        <li>
          <Ui>Same as Accounts</Ui>
          {ownDefault ? "" : " (the default)"}: the Accounts tab&apos;s order on this device,
          whether that&apos;s a column sort or your own order there. The line beside it says which.
        </li>
        <li>
          <Ui>{own}</Ui>
          {ownDefault ? " (the default)" : ""}: this page&apos;s own order, which you set by
          dragging.
        </li>
        <li>
          <Ui>Name</Ui>, <Ui>Team</Ui>, <Ui>Group</Ui> (accounts in no group come last) and{" "}
          <Ui>Level</Ui>.
        </li>
        <li>
          <Ui>{count}</Ui>: {countMeaning}
        </li>
      </HelpList>
      <p>
        For the last five, the <Ui>Ascending</Ui> / <Ui>Descending</Ui> button beside it flips the
        direction; Level and {count} start with the biggest first. Your choice is remembered on this
        device
        {shared ? <>, {shared}</> : null}.
      </p>
    </HelpSection>
  );
}

/** Dragging accounts (rows by their grip, or cards by their header) and group boxes. */
export function DraggingHelp({
  handle,
  own,
  groupFilters,
  extra,
  sortedLine,
  note,
  sortLabel = "Sort By",
}: {
  handle: "row" | "card" | "account";
  /** The order dragging sets ("Battle Order"). */
  own: string;
  /** Whether the page has the group filters, which also turn dragging off. */
  groupFilters?: boolean;
  /** Anything else on the page that turns dragging off. */
  extra?: ReactNode;
  /** What dragging while sorted another way does, if not the usual Sort By switch. */
  sortedLine?: ReactNode;
  /** One more line about this page. */
  note?: ReactNode;
  /** The account sort's label, if not "Sort By". */
  sortLabel?: string;
}) {
  const what =
    handle === "row" ? (
      <>
        a row by its grip (<InlineIcon icon={GripVertical} />)
      </>
    ) : handle === "card" ? (
      "a card by its header"
    ) : (
      "an account by its name"
    );
  return (
    <HelpSection title="Dragging">
      <p>
        Drag {what} to change <Ui>{own}</Ui>. Accounts in the same group sit together in a box in
        the group&apos;s color (or a darker team color when everyone in it is on one team); drag the
        box&apos;s label to move the whole group.
      </p>
      <HelpList>
        <li>
          An account dragged out of its group&apos;s box keeps its group. It shows in a box of its
          own until you drop it next to the rest of its group.
        </li>
        <li>
          {sortedLine ?? (
            <>
              If the page is sorted another way, dragging saves the order you see (with your move)
              as {own} and switches <Ui>{sortLabel}</Ui> to it.
            </>
          )}
        </li>
        <li>
          On a touch screen, press and hold for a moment before dragging, so swiping still scrolls.
          With a keyboard: Space picks up, the arrow keys move, Space drops and Escape cancels.
        </li>
        <li>
          Dragging is off while you search{groupFilters ? ", while a group filter is on" : ""}
          {extra}, and when the page is filtered to one account.
        </li>
        {note && <li>{note}</li>}
      </HelpList>
    </HelpSection>
  );
}

/** The "Show bulk accounts" switch. */
export function BulkAccountsHelp() {
  return (
    <HelpSection title="Bulk Accounts">
      <p>
        Bulk accounts are throwaway accounts (marked <Ui>Bulk</Ui> on the Accounts tab).
        They&apos;re hidden here until you turn on <Ui>Show bulk accounts</Ui>, which appears once
        you have any. The switch is remembered on this device, separately for each page. Hidden bulk
        accounts keep their places in the order.
      </p>
    </HelpSection>
  );
}

/** The account list in a dialog that checks something off for many accounts, and its Undo. */
export function CheckOffAccountsHelp({ undo }: { undo: ReactNode }) {
  return (
    <>
      <HelpSection title="Accounts">
        <p>
          The list has the accounts the page is showing now, in the same order, so the search box, a
          group filter and <Ui>Show bulk accounts</Ui> decide who&apos;s in it. An account the page
          hides is never changed.
        </p>
        <HelpList>
          <li>
            Everyone starts selected. Unselect the ones to leave out; <Ui>Select All</Ui> and{" "}
            <Ui>Select None</Ui> change the whole list.
          </li>
          <li>
            The ones you unselect are remembered on this device, for every column on this page, even
            if you cancel. They stay unselected until you select them again. New accounts start
            selected.
          </li>
          <li>Greyed out accounts already have it and aren&apos;t changed.</li>
        </HelpList>
      </HelpSection>
      <HelpSection title="Undo">
        <p>
          After you check off, <Ui>Undo</Ui> shows at the bottom of the page for 8 seconds. {undo}
        </p>
      </HelpSection>
    </>
  );
}

/** Favorites Only. */
export function GroupFiltersHelp() {
  return (
    <HelpSection title="Group Filters">
      <HelpList>
        <li>
          <InlineIcon icon={Star} />
          <Ui>Favorites Only</Ui> keeps starred accounts and the accounts in starred groups.
        </li>
        <li>
          To narrow the page to groups with a tag, type the tag in the search (group tags are set in{" "}
          <Ui>Manage Groups</Ui> on the Accounts tab).
        </li>
      </HelpList>
      <p>
        Favorites Only shows once you have groups or starred accounts. It isn&apos;t remembered, and
        dragging is off while it&apos;s on.
      </p>
    </HelpSection>
  );
}

/** Filtering a page from the side nav. `extra` adds what's different on this page. */
export function SideNavFilterHelp({ extra }: { extra?: ReactNode }) {
  return (
    <HelpSection title="Side Nav Filter">
      <p>
        Pick a group or an account in the side nav (on the left; the <InlineIcon icon={Menu} />{" "}
        button at the top shows or hides it) to see this page for just that group or account, under
        a <Ui>Filtered to</Ui> bar. <Ui>Show All</Ui>, or picking the same item again, brings
        everything back, and the top tabs keep the filter as you switch pages.
      </p>
      <HelpList>
        <li>
          While filtered, <Ui>Show bulk accounts</Ui> and the group filters are hidden, and a
          group&apos;s bulk accounts are included.
        </li>
        <li>
          Filtered to one account, <Ui>Sort By</Ui> and dragging are hidden too.
        </li>
        {extra}
      </HelpList>
    </HelpSection>
  );
}

/**
 * How to open an account's notes for this page's tab: its name in the table (`names`: "only" when
 * the page is just a table, "table" when other views use the note button), or the note button.
 */
export function NotesButtonHelp({
  tab,
  names,
  extra,
}: {
  tab: string;
  names?: "only" | "table";
  extra?: ReactNode;
}) {
  return (
    <HelpSection title="Notes">
      <p>
        {names === "only" ? (
          <>Click an account&apos;s name to open its notes for this tab, {tab}.</>
        ) : names === "table" ? (
          <>
            In the table, click an account&apos;s name to open its notes for this tab, {tab};
            elsewhere use the note button (
            <InlineIcon icon={StickyNote} /> with the number of open notes).
          </>
        ) : (
          <>
            The note button (<InlineIcon icon={StickyNote} /> with the number of open notes) beside
            each account opens its notes for this tab, {tab}.
          </>
        )}{" "}
        {names
          ? "A small yellow circle on the name's corner shows how many of its notes are open. "
          : ""}
        Notes can be High priority, have tags and a due date, and open ones show on Home. The ? in
        the notes dialog explains the rest.
        {extra ? <> {extra}</> : null}
      </p>
    </HelpSection>
  );
}
