// Help for Home and its Customize Home dialog.

import { EllipsisVertical, GripVertical, Menu, Pin } from "lucide-react";
import { HelpList, HelpSection, InlineIcon, Ui, type HelpTopic } from "./parts";

export const homeHelp: HelpTopic = {
  title: "Home",
  body: (
    <>
      <p>
        What needs doing across your accounts: the notes you&apos;re working on, your open notes by
        due date, priority and tag, a short summary of each tracker tab, and your accounts&apos;
        totals. It&apos;s where you land after signing in.
      </p>

      <HelpSection title="Currently Working On">
        <HelpList>
          <li>
            The <InlineIcon icon={Pin} /> button on any note pins it here, on your first board; on a
            board it pins it to that board. Click it again to unpin. Ticking a note done unpins it.
          </li>
          <li>
            Drag a note by its <InlineIcon icon={GripVertical} /> grip to reorder it or move it to
            another board (or pick it up with Space, move it with the arrow keys, and drop it with
            Space). Dropping a note pins it where it lands.
          </li>
          <li>
            <Ui>Add Board</Ui> makes another board. A board can also have a filter (tags, tabs,
            accounts, High only): it then shows the open notes that match, under{" "}
            <Ui>Matching the filter</Ui>, below its pinned ones.
          </li>
          <li>
            A board&apos;s <InlineIcon icon={EllipsisVertical} /> menu edits it, moves it earlier or
            later, or deletes it (its pinned notes move to the first board left). You always keep at
            least one board.
          </li>
          <li>
            The <Ui>Notes from</Ui> chips don&apos;t change this section, and filtering Home from
            the side nav shows only those accounts&apos; notes here too.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Tiles">
        <HelpList>
          <li>
            <Ui>Overdue</Ui>: open notes past their due date and hour (red when there are any).
          </li>
          <li>
            <Ui>Due This Week</Ui>: open notes due in the next 7 days.
          </li>
          <li>
            <Ui>High Priority</Ui>: every open High note.
          </li>
          <li>
            <Ui>Open Notes</Ui>: every open note; it opens the notes feed on the Accounts tab.
          </li>
          <li>
            <Ui>Stale Counts</Ui>: accounts whose counts haven&apos;t changed lately (see Account
            Summary).
          </li>
        </HelpList>
        <p>Click a tile to jump to its section.</p>
      </HelpSection>

      <HelpSection title="Notes From">
        <p>
          The <Ui>Notes from</Ui> chips pick which tabs&apos; notes count on this page. They start
          from your Customize Home choice and change only this visit; <Ui>Reset</Ui> goes back to
          it.
        </p>
      </HelpSection>

      <HelpSection title="Note Sections">
        <HelpList>
          <li>
            <Ui>Overdue and Due Soon</Ui>: open notes past due or due in the next 7 days, soonest
            first.
          </li>
          <li>
            <Ui>High Priority</Ui>: open High notes that aren&apos;t already listed above.
          </li>
          <li>
            <Ui>By Tag</Ui>: a card for each tag with open notes. Tags you hide in Customize Home
            are left out; <Ui>Show hidden tags</Ui> brings them back for this visit.
          </li>
        </HelpList>
        <p>
          Tick a note&apos;s box to mark it done. Where it is (“Battle Parties › Fire › Charizard”,
          “Outbox › Bulk”) links to each part for its account; a Pokémon&apos;s name also opens its
          details. Its menu edits, reprioritizes or deletes it.
        </p>
      </HelpSection>

      <HelpSection title="Tracker Sections">
        <p>
          Each lists up to 8 rows, then “and N more”, with a link to its tab. Bulk accounts are left
          out.
        </p>
        <HelpList>
          <li>
            <Ui>Lucky Friends</Ui>: accounts that aren&apos;t lucky friends with your main account
            yet. With no main account (set one in an account&apos;s menu on Accounts), accounts with
            no lucky friends at all.
          </li>
          <li>
            <Ui>Battle Parties</Ui>: party types each account hasn&apos;t made, hasn&apos;t ranked,
            or ranked C or D.
          </li>
          <li>
            <Ui>Wishlist</Ui>: each Pokémon still needed (Needs or Replace boxes), the most accounts
            first.
          </li>
          <li>
            <Ui>Unown</Ui>: letters each account has in no form yet, closest to all 28 first.
          </li>
          <li>
            <Ui>Medals</Ui>: medals with a count that are closest to their next tier.
          </li>
          <li>
            <Ui>Gyms</Ui>: Pokémon in gyms, the longest held first.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Account Summary">
        <p>
          Your totals of coins, raid passes, remote raid passes, Max Particles, Rare Candy and Rare
          Candy XL, leaving bulk accounts out. <Ui>Stale Counts</Ui> lists accounts none of whose
          counts changed in 14 days (or ever), so you know which to check in the game.
        </p>
      </HelpSection>

      <HelpSection title="Customize Home">
        <p>
          Hide the sections, tabs and tags you don&apos;t want here. It&apos;s saved to your
          account, so it&apos;s the same on every device.
        </p>
      </HelpSection>

      <HelpSection title="Side Nav Filter">
        <p>
          Pick a group or account in the side nav to see Home for just those accounts (bulk ones
          included). <Ui>Show All</Ui>, or picking the same item again, brings everything back.
        </p>
      </HelpSection>

      <HelpSection title="Getting Around">
        <HelpList>
          <li>
            The tabs along the top open each tracker (on phones, the tab name at the top is a menu).
          </li>
          <li>
            The side nav lists your groups, accounts and bulk accounts. The{" "}
            <InlineIcon icon={Menu} /> button shows or hides it, and the sections you fold away stay
            folded on this device. Picking an item filters whichever tab you&apos;re on.
          </li>
          <li>
            Your name at the top right opens <Ui>Settings</Ui> (name, password, theme),{" "}
            <Ui>Tags</Ui> (the tags on your notes), <Ui>Send Feedback</Ui> and <Ui>Sign Out</Ui>.
          </li>
          <li>Every page and most dialogs have a ? like this one.</li>
        </HelpList>
      </HelpSection>
    </>
  ),
};

export const workingOnBoardHelp: HelpTopic = {
  title: "Board",
  body: (
    <>
      <p>
        A board in Home&apos;s Currently Working On. It holds the notes you pin or drag to it, in
        your order.
      </p>
      <HelpSection title="Filter">
        <p>
          Pick tags, tabs, accounts or <Ui>High priority only</Ui> to also show the open notes that
          match, below the pinned ones. A note must match every part you pick (any of a part&apos;s
          choices), and notes pinned to any board aren&apos;t repeated. Pick nothing for a board of
          pinned notes only.
        </p>
        <p>
          Dragging a matching note pins it. Deleting a tag or an account takes it out of the filter.
        </p>
      </HelpSection>
    </>
  ),
};

export const customizeHomeHelp: HelpTopic = {
  title: "Customize Home",
  body: (
    <>
      <p>
        Pick what Home shows. Changes save as you go, to your account, so Home looks the same on
        every device. What you switch off is remembered as hidden, so new tags and tabs show on
        their own.
      </p>
      <HelpSection title="Sections">
        <p>
          Each of Home&apos;s sections. Turning off Overdue and Due Soon, High Priority or Account
          Summary also hides its tile.
        </p>
      </HelpSection>
      <HelpSection title="Tabs">
        <p>
          Notes from these tabs count on Home. The <Ui>Notes from</Ui> chips on Home change this for
          one visit only.
        </p>
      </HelpSection>
      <HelpSection title="Tags">
        <p>
          Tags that get a card under By Tag. A hidden tag&apos;s notes still show in the other
          sections.
        </p>
      </HelpSection>
    </>
  ),
};
