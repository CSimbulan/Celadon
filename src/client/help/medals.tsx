// Help for the Medals tab and its dialogs (checking a medal off for many accounts, a medal's
// targets, an account's progress).

import { HelpList, HelpSection, Ui, type HelpTopic } from "./parts";
import {
  BulkAccountsHelp,
  CheckOffAccountsHelp,
  DraggingHelp,
  NotesButtonHelp,
  SearchHelp,
  SideNavFilterHelp,
  SortByHelp,
} from "./shared";

export const medalsHelp: HelpTopic = {
  title: "Medals",
  body: (
    <>
      <p>
        Each account&apos;s progress on the game&apos;s medals, and any you add yourself. Accounts
        are rows, medals are columns grouped by category (Activity, Battle, Pokédex, Type, My
        Medals, then Legacy). Each medal has four tiers: Bronze, Silver, Gold and Platinum.
      </p>

      <HelpSection title="Cells">
        <p>
          Click a cell to set that account&apos;s progress: type its count from the game, or just
          pick the tier it has reached if you don&apos;t want to keep the count. A cell shows the
          tier, and with a count, the number and a bar to the next tier.
        </p>
      </HelpSection>

      <HelpSection title="Legacy 50">
        <p>
          The last medal has one rank: an account has it or doesn&apos;t. The game gave it in 2025
          with the level reached on it, 41 to 50, so its cell shows that level&apos;s medal. Having
          it counts as a Platinum medal.
        </p>
      </HelpSection>

      <HelpSection title="Platinum">
        <p>
          The last column, which stays in place as you scroll sideways, counts each account&apos;s
          medals at Platinum out of all medals, whatever the search or filters show. On phones the
          count is in brackets after the account&apos;s name instead.
        </p>
      </HelpSection>

      <HelpSection title="Last Updated">
        <p>
          Hover an account&apos;s name to see when any of its medals was last saved, and a cell to
          see when that medal was (“Updated 3 days ago”); the progress dialog shows it too. Every{" "}
          <Ui>Save</Ui> counts, even of the same number, so saving an unchanged count marks it as
          checked.
        </p>
      </HelpSection>

      <HelpSection title="Medal Names">
        <p>
          Hover a medal&apos;s name to see it in full with what it counts, and to light up its
          column. Click it to check the medal off for many accounts at once: pick a rank (Platinum
          to start with) and the accounts. <Ui>Edit Medal</Ui> in that dialog changes its targets if
          the game has changed them, or edits or deletes a medal of your own. <Ui>Add Medal</Ui>{" "}
          makes your own.
        </p>
      </HelpSection>

      <HelpSection title="Display">
        <HelpList>
          <li>
            <Ui>Not Platinum Yet</Ui> hides medals every shown account has finished. It isn&apos;t
            remembered.
          </li>
          <li>
            <Ui>Compact</Ui> shows just the tier; <Ui>Detailed</Ui> adds the count and the bar.
          </li>
          <li>
            <Ui>Show Platinum details</Ui> (Detailed only) adds the count to finished medals too;
            off, they show just the badge.
          </li>
          <li>
            <Ui>Show Rank As</Ui>: <Ui>Image</Ui> shows the game&apos;s medal pictures,{" "}
            <Ui>Text</Ui> a colored tier name. Your own medals always use text.
          </li>
        </HelpList>
        <p>The view and both display choices are remembered on this device.</p>
      </HelpSection>

      <HelpSection title="Phones">
        <p>
          Phones get the same table, which scrolls both ways; names and medals stay in place. The
          Platinum count shows after each name, as “(19)”.
        </p>
      </HelpSection>

      <SortByHelp
        own="Medal Order"
        ownDefault={false}
        count="Platinum Medals"
        countMeaning="how many medals each account has finished."
      />

      <SearchHelp
        example="(ash, misty) & gym"
        finds="Text matches a medal's name, what it counts and its category, and an account's name, group, group tags, team, friend code and referral code."
        picks="Medal suggestions are offered too. Account, group and team chips pick the rows; medal and text chips pick the columns. An account shows if a chip picked it or any of its medals matches."
      />

      <NotesButtonHelp tab="Medals" names="only" />
      <BulkAccountsHelp />
      <DraggingHelp handle="row" own="Medal Order" />
      <SideNavFilterHelp />
    </>
  ),
};

/** Help for adding a medal, or editing one (`editing`). */
export function medalHelp(editing: boolean): HelpTopic {
  return {
    title: editing ? "Edit Medal" : "Add Medal",
    body: (
      <>
        <p>
          A medal&apos;s four <Ui>Targets</Ui>: the counts needed for Bronze, Silver, Gold and
          Platinum. Each must be a whole number from 1 and higher than the one before; commas are
          fine.
        </p>
        <HelpSection title="Game Medals">
          <p>
            Only the targets can be changed, for when the game changes them. Once you have,{" "}
            <Ui>Use These</Ui> puts the game&apos;s own numbers back.
          </p>
        </HelpSection>
        <HelpSection title="Your Own Medals">
          <HelpList>
            <li>
              <Ui>Name</Ui> (up to 40 characters) and <Ui>Description</Ui>, what it counts (up to
              80).
            </li>
            <li>They go under My Medals, after the game&apos;s. You can have up to 100.</li>
            <li>
              <Ui>Delete This Medal</Ui> deletes it and every account&apos;s progress on it, after
              asking.
            </li>
          </HelpList>
        </HelpSection>
        <p>Changing targets moves accounts to the tier their count now reaches.</p>
      </>
    ),
  };
}

export const checkOffMedalHelp: HelpTopic = {
  title: "Check Off Medal",
  body: (
    <>
      <p>
        Sets one medal to the same rank for many accounts at once. It only ever moves an account up:
        one that&apos;s already at that rank or higher keeps what it has, count and all.
      </p>
      <HelpSection title="Rank">
        <p>
          Pick <Ui>Bronze</Ui>, <Ui>Silver</Ui>, <Ui>Gold</Ui> or <Ui>Platinum</Ui> (picked to start
          with). Only the rank is saved, so an account&apos;s lower count is cleared. What each
          account has now is at the right of its name.
        </p>
      </HelpSection>
      <HelpSection title="Legacy 50">
        <p>
          Legacy 50 has one rank, with the level reached on it, so pick a level from 41 to 50
          instead. Accounts with that level or a higher one aren&apos;t changed.
        </p>
      </HelpSection>
      <CheckOffAccountsHelp undo="It puts back each account's old rank or count, and when it was saved." />
      <HelpSection title="Edit Medal">
        <p>
          <Ui>Edit Medal</Ui> opens the medal&apos;s own dialog: its targets, or everything about a
          medal of your own. Legacy 50 has nothing to edit.
        </p>
      </HelpSection>
    </>
  ),
};

export const medalProgressHelp: HelpTopic = {
  title: "Medal Progress",
  body: (
    <>
      <p>
        One account&apos;s progress on one medal. The line under its description gives the four
        targets, and the line under that when it was last saved. <Ui>Save</Ui> keeps it, and counts
        as an update even if nothing changed (it marks the medal as checked); <Ui>Exit</Ui> asks
        first if you&apos;ve changed something.
      </p>
      <HelpSection title="Progress">
        <p>
          Type the count the game shows. The tier it reaches is picked for you, and the bar says how
          far there is to the next one.
        </p>
      </HelpSection>
      <HelpSection title="Rank">
        <p>
          Or skip the count and just pick the tier reached: <Ui>None</Ui>, <Ui>Bronze</Ui>,{" "}
          <Ui>Silver</Ui>, <Ui>Gold</Ui> or <Ui>Platinum</Ui>. Picking one empties the count. A
          count always wins over a picked tier, and None with no count clears the medal.
        </p>
      </HelpSection>
      <HelpSection title="Legacy 50">
        <p>
          Legacy 50 has no count or tiers: pick <Ui>Don&apos;t Have</Ui>, or the level on the
          account&apos;s medal, <Ui>41</Ui> to <Ui>50</Ui>.
        </p>
      </HelpSection>
    </>
  ),
};
