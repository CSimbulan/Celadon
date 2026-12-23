// Help for the Accounts tab and its dialogs (Add Account, bulk accounts, import, groups).

import { Copy, EllipsisVertical, Star, StickyNote } from "lucide-react";
import { HelpList, HelpSection, InlineIcon, Ui, type HelpTopic } from "./parts";
import { DraggingHelp, SearchHelp, SideNavFilterHelp } from "./shared";

/** Field limits, said the same way on the page and in Add Account. */
function LimitsList() {
  return (
    <HelpList>
      <li>
        <Ui>Name</Ui>: up to 15 characters, Pokémon GO&apos;s trainer name limit. Each account needs
        its own name (capitals and extra spaces don&apos;t make a different one).
      </li>
      <li>
        <Ui>Level</Ui>: 1 to 80.
      </li>
      <li>
        <Ui>Friend Code</Ui>: 12 digits; spaces and dashes are ignored. Leave it blank if you
        don&apos;t want it here.
      </li>
      <li>
        <Ui>Referral Code</Ui>: letters and numbers, up to 20, saved in capitals.
      </li>
      <li>
        <Ui>Raid Passes</Ui>, <Ui>Remote Raid Passes</Ui>, <Ui>Max Particles</Ui>, <Ui>Coins</Ui>,{" "}
        <Ui>Rare Candy</Ui> and <Ui>Rare Candy XL</Ui>: whole numbers from 0 to 99,999. Commas are
        fine (“1,000”).
      </li>
    </HelpList>
  );
}

export const accountsHelp: HelpTopic = {
  title: "Accounts",
  body: (
    <>
      <p>
        Every Pokémon GO account you play, in one table: team, level, codes and the items you keep
        count of. Every other tab works from these accounts, so start here. Below the table is a
        feed of every note on every tab.
      </p>

      <HelpSection title="Buttons">
        <HelpList>
          <li>
            <Ui>Add Account</Ui> adds one account (its own ? explains each field).
          </li>
          <li>
            <Ui>Create Bulk Accounts</Ui> makes many throwaway accounts at once, numbered after a
            prefix. <Ui>Delete Bulk Accounts</Ui> appears once you have some.
          </li>
          <li>
            <Ui>Manage Groups</Ui> renames, colors, stars, tags and deletes your groups.
          </li>
          <li>
            <Ui>Export Accounts</Ui> downloads a file with every account and everything tracked for
            it (notes, lucky friends, parties, Outbox, Wishlist, Unown, medals, gyms), plus your
            groups, tags, Wishlist columns, medals and Currently Working On boards (with which notes
            are pinned). <Ui>Import Accounts</Ui> reads such a file back, here or on another login.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Editing">
        <p>
          Click any value to change it. <Ui>Enter</Ui> or clicking away saves; <Ui>Escape</Ui>{" "}
          cancels. If a value isn&apos;t allowed, the cell stays open with the reason under it. Team
          is a dropdown that saves as soon as you pick.
        </p>
        <LimitsList />
        <p>
          Hover a count to see when it last changed (“Updated 3 days ago”). Only a real change
          counts, and Home lists accounts whose counts haven&apos;t changed in 14 days. Friend codes
          have a <InlineIcon icon={Copy} /> copy button.
        </p>
      </HelpSection>

      <HelpSection title="Sorting">
        <p>
          Click a column heading to sort by it, and again to flip the direction. The counts&apos;
          headings are pictures (hover for the name), in this order: Raid Passes (green), Remote
          Raid Passes (blue), Max Particles, Coins, Rare Candy and Rare Candy XL. Level and the
          counts start with the biggest first; teams go Mystic, Valor, Instinct, No Team.{" "}
          <Ui>Your Order</Ui> goes back to your own order, which you set by dragging. The sort is
          remembered on this device, and other tabs can follow it with <Ui>Same as Accounts</Ui>.
        </p>
      </HelpSection>

      <HelpSection title="Row Menu">
        <p>
          Each row&apos;s <InlineIcon icon={EllipsisVertical} /> menu has:
        </p>
        <HelpList>
          <li>
            <Ui>Notes</Ui>, the same as the <InlineIcon icon={StickyNote} /> button in the Notes
            column (the number is its open notes on this tab).
          </li>
          <li>
            <Ui>Group</Ui>: put the account in a group, take it out (<Ui>No Group</Ui>), or make a{" "}
            <Ui>New Group</Ui> with it in. An account is in one group at most. Accounts of a group
            sit together in a box on every tab.
          </li>
          <li>
            <Ui>Mark as Bulk</Ui> hides it on every page until that page&apos;s{" "}
            <Ui>Show bulk accounts</Ui> is on.
          </li>
          <li>
            <Ui>Mark as Favorite</Ui> stars it (<InlineIcon icon={Star} />) for the{" "}
            <Ui>Favorites Only</Ui> filters.
          </li>
          <li>
            <Ui>Mark as Main</Ui>: the account your alts trade to. There&apos;s one at most;
            it&apos;s always a favorite and moves to the top of Your Order once (you can drag it
            away after). Home and the Outbox use it to show who isn&apos;t lucky friends with it
            yet.
          </li>
          <li>
            <Ui>Delete Account</Ui> deletes the account and everything tracked for it. It can&apos;t
            be undone.
          </li>
        </HelpList>
        <p>
          Beside a name: a star for a favorite, a gold <Ui>Main</Ui> tag, a <Ui>Bulk</Ui> tag, and a
          strip in the group&apos;s color.
        </p>
      </HelpSection>

      <DraggingHelp
        handle="row"
        own="Your Order"
        sortedLine={
          <>
            If the table is sorted by a column, dragging saves the order you see (with your move) as
            Your Order and switches back to it.
          </>
        }
      />

      <SearchHelp
        example="(ash, misty) & mystic"
        finds="Text matches an account's name, group, group tags, team, friend code (with or without spaces) and referral code."
        picks="Every chip widens the search: Ash + Misty shows both. Accounts that don't match are hidden from the table (not from the notes feed)."
      />

      <HelpSection title="Bulk Accounts">
        <p>
          Bulk accounts are hidden from the table until you turn on <Ui>Show bulk accounts</Ui>,
          which appears once you have any. It&apos;s remembered on this device.
        </p>
      </HelpSection>

      <HelpSection title="Notes Feed">
        <p>
          Every note on every tab, including notes on single Pokémon: open first, then High
          priority, then the soonest due, then the newest. Filter it by tab, account and tag, and
          tick <Ui>Show done</Ui> to see finished ones. The filters reset when you leave the page.
        </p>
      </HelpSection>

      <SideNavFilterHelp
        extra={<li>The notes feed shows only the picked accounts&apos; notes.</li>}
      />
    </>
  ),
};

export const addAccountHelp: HelpTopic = {
  title: "Add Account",
  body: (
    <>
      <p>
        Adds one Pokémon GO account. Only the name is needed; everything else can be filled in later
        by clicking it in the table.
      </p>
      <HelpSection title="Fields">
        <LimitsList />
        <HelpList>
          <li>
            <Ui>Team</Ui>: Mystic, Valor, Instinct or No Team.
          </li>
          <li>
            <Ui>Group</Ui>: one of your groups (starred ones first), <Ui>No Group</Ui>, or{" "}
            <Ui>New Group</Ui>, which asks for the new group&apos;s name (up to 30 characters, not
            one you already have) and makes it along with the account.
          </li>
          <li>
            <Ui>Bulk Account</Ui> marks it as a throwaway account, hidden on every page unless that
            page&apos;s <Ui>Show bulk accounts</Ui> is on.
          </li>
        </HelpList>
        <p>Counts above 0 are recorded as updated now (hover a count in the table to see when).</p>
      </HelpSection>
      <HelpSection title="Notes">
        <p>
          Optionally write notes for the account: <Ui>Add Note</Ui> opens a dialog for the text,
          High priority, tags and a due date, and its <Ui>Save</Ui> puts the note in a list here
          (the X removes one). They&apos;re created on the Accounts tab when you click{" "}
          <Ui>Add Account</Ui>.
        </p>
      </HelpSection>
      <HelpSection title="Leaving">
        <p>
          If you&apos;ve typed anything, <Ui>Cancel</Ui>, Escape or clicking outside asks before
          throwing it away.
        </p>
      </HelpSection>
    </>
  ),
};

export const bulkAccountsHelp: HelpTopic = {
  title: "Create Bulk Accounts",
  body: (
    <>
      <p>
        Makes many throwaway accounts at once, named a prefix followed by a number: aaa0000, aaa0001
        and so on. Bulk accounts are hidden on every page until that page&apos;s{" "}
        <Ui>Show bulk accounts</Ui> is on, and the side nav lists them in their own section.
      </p>
      <HelpSection title="Fields">
        <HelpList>
          <li>
            <Ui>Name Prefix</Ui>: the start of every name.
          </li>
          <li>
            <Ui>Last Number</Ui>: the final account&apos;s number. At most 500 accounts at once.
          </li>
          <li>
            <Ui>Digits</Ui>: numbers are padded with zeros to this many digits (1 to 6). The prefix
            and digits together must fit the 15-character name limit.
          </li>
          <li>
            <Ui>Start At</Ui>: number from 0 or from 1.
          </li>
          <li>
            <Ui>Team</Ui>: every new account gets this team.
          </li>
          <li>
            <Ui>Group</Ui>: by default a new group named after the prefix (or your group of that
            name, if you have one). You can pick another group, No Group, or type another name.
          </li>
        </HelpList>
        <p>The line under the fields shows the first and last names before you create them.</p>
      </HelpSection>
      <HelpSection title="Names Already Taken">
        <p>
          Names you already have (capitals don&apos;t matter) are skipped and listed afterwards. A
          new group is only made if at least one account is.
        </p>
      </HelpSection>
    </>
  ),
};

export const deleteBulkAccountsHelp: HelpTopic = {
  title: "Delete Bulk Accounts",
  body: (
    <>
      <p>
        Deletes several bulk accounts at once. Only bulk accounts are listed; delete a normal
        account from its row&apos;s menu.
      </p>
      <HelpSection title="Choosing">
        <HelpList>
          <li>
            <Ui>Filter by Name</Ui> shows accounts whose name contains what you type; <Ui>Group</Ui>{" "}
            shows one group&apos;s (or <Ui>No Group</Ui>).
          </li>
          <li>
            Tick accounts one by one, or <Ui>Select Shown</Ui> to tick everything the filters show.{" "}
            <Ui>Clear Selection</Ui> unticks everything.
          </li>
          <li>Ticked accounts stay ticked when a filter hides them; the count shows them all.</li>
        </HelpList>
      </HelpSection>
      <HelpSection title="Deleting">
        <p>
          <Ui>Delete</Ui> asks once more, then deletes the accounts with everything tracked for them
          (notes, lucky friends, battle parties, Outbox, Wishlist, Unown, medals and gyms). It
          can&apos;t be undone. Their groups stay, even if empty.
        </p>
      </HelpSection>
    </>
  ),
};

export const importAccountsHelp: HelpTopic = {
  title: "Import Accounts",
  body: (
    <>
      <p>
        Adds accounts from a file made by <Ui>Export Accounts</Ui>, from this login or another.
        Nothing is saved until you press <Ui>Import</Ui>.
      </p>
      <HelpSection title="Preview">
        <p>After you pick the file (up to 10 MB), the dialog lists what importing would do:</p>
        <HelpList>
          <li>the accounts it adds, and the ones it skips because you already have that name;</li>
          <li>
            the groups, note tags, Wishlist columns and medals of your own those accounts use and
            you don&apos;t have yet, and medal targets it would change;
          </li>
          <li>
            the Currently Working On boards in the file you don&apos;t have a board named like;
          </li>
          <li>anything in the file it can&apos;t use.</li>
        </HelpList>
      </HelpSection>
      <HelpSection title="Importing">
        <p>
          Each added account comes with everything tracked for it. You keep at most one main
          account. Pinned notes go to the end of their board (your own board where the names match).
          If anything fails, nothing is added.
        </p>
      </HelpSection>
    </>
  ),
};

export const newGroupHelp: HelpTopic = {
  title: "New Group",
  body: (
    <>
      <p>
        Makes a group. Accounts of a group sit together in a box on every tab, can be shown alone
        from the side nav, and can share tags and a color (set in <Ui>Manage Groups</Ui>).
      </p>
      <HelpSection title="Name">
        <p>
          Up to 30 characters, and not a name you already have (capitals don&apos;t matter). Opened
          from an account&apos;s menu, that account joins the new group.
        </p>
      </HelpSection>
    </>
  ),
};

export const manageGroupsHelp: HelpTopic = {
  title: "Manage Groups",
  body: (
    <>
      <p>
        Every group, starred ones first. Changes save as you go. To put an account in a group, use
        the Group part of its row&apos;s menu on the Accounts tab.
      </p>
      <HelpSection title="New Group">
        <p>Type a name (up to 30 characters, not one you have) and press Create Group or Enter.</p>
      </HelpSection>
      <HelpSection title="Each Group">
        <HelpList>
          <li>
            The <InlineIcon icon={Star} /> star makes it a favorite: <Ui>Favorites Only</Ui> keeps
            its accounts, and it&apos;s listed first in menus.
          </li>
          <li>Click the name to rename it (Enter saves, Escape cancels).</li>
          <li>
            <Ui>Color</Ui> is the box&apos;s color on every tab. <Ui>Default</Ui> uses a darker team
            color when every account in it is on one team, otherwise a plain one.
          </li>
          <li>
            <Ui>Tags</Ui>: up to 10, each up to 20 characters. They show on the group&apos;s box,
            and every page&apos;s search finds the group&apos;s accounts by them.
          </li>
          <li>
            The trash can deletes the group. Its accounts stay, in no group; its tags and color are
            lost.
          </li>
        </HelpList>
      </HelpSection>
    </>
  ),
};
