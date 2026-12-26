// Help for the Outbox and Bulk Outbox pages and their add / edit dialog.

import { Plus, StickyNote, X } from "lucide-react";
import { HelpList, HelpSection, InlineIcon, Ui, type HelpTopic } from "./parts";
import {
  BulkAccountsHelp,
  DraggingHelp,
  GroupFiltersHelp,
  NotesButtonHelp,
  SearchHelp,
  SideNavFilterHelp,
  SortByHelp,
} from "./shared";

/** Help for /outbox, or /outbox/bulk with `bulk`. */
export function outboxHelp(bulk: boolean): HelpTopic {
  return {
    title: bulk ? "Bulk Outbox" : "Outbox",
    body: (
      <>
        <p>
          {bulk
            ? "Throwaway Pokémon each account will send to your main account, kept apart from the Outbox so they don't crowd it. They show nowhere else."
            : "What each account (usually an alt) will send to your main account in trades."}{" "}
          The <Ui>Outbox</Ui> / <Ui>Bulk</Ui> buttons above the heading switch between the two
          pages, which share their account order, view and sort. Each keeps its own notes: one
          written on Bulk is on Outbox › Bulk.
        </p>

        <HelpSection title="Pokémon">
          <HelpList>
            <li>
              <Ui>Add Pokémon</Ui>, or the dashed <InlineIcon icon={Plus} /> after an account&apos;s
              Pokémon, adds one.
            </li>
            <li>
              Adding a Pokémon an account already has, with the same tags and details
              {bulk ? " (and level)" : ""}, adds to its count (up to 9,999). The count shows as ×N.
            </li>
            <li>
              Click a Pokémon to edit its tags, details, quantity and note. Shiny and purified icons
              show on it, XXS or XXL in its picture&apos;s bottom-left corner,{" "}
              <InlineIcon icon={StickyNote} /> means it has a note, and the other tags show when you
              hover it.
            </li>
            <li>
              The <InlineIcon icon={X} /> removes it at once. <Ui>Undo</Ui> at the bottom of the
              screen puts it back (with its notes) for 8 seconds; only the latest removal can be
              undone.
            </li>
            {bulk && (
              <li>
                <Ui>Show level</Ui> puts each Pokémon&apos;s level on it (remembered on this device,
                on to start with).
              </li>
            )}
          </HelpList>
          <p>The total above the list counts the Pokémon of the accounts shown.</p>
        </HelpSection>

        <HelpSection title="Sort Pokémon By">
          <p>
            <Ui>Sort Pokémon By</Ui> picks the order of the Pokémon inside each account (
            <Ui>Sort Accounts By</Ui> orders the accounts themselves):
          </p>
          <HelpList>
            <li>
              <Ui>Your Order</Ui> (the default): the order you drag them into. Pokémon you
              haven&apos;t dragged yet come after, oldest first.
            </li>
            <li>
              <Ui>Pokédex Number</Ui>, <Ui>Name</Ui> (A to Z), <Ui>Quantity</Ui> (most first) and{" "}
              <Ui>Date Added</Ui> (oldest first).
            </li>
          </HelpList>
          <p>
            Drag a Pokémon to move it within its account (it can&apos;t be dragged to another
            account). If the Pokémon are sorted another way, dragging saves the order you see (with
            your move) as Your Order for every account, and switches to it. On a touch screen, press
            and hold first; with a keyboard, Space picks it up (Enter still edits it). Dragging
            Pokémon is off while you search. Your choice is remembered on this device, for both the
            Outbox and Bulk pages.
          </p>
        </HelpSection>

        <HelpSection title="Views">
          <p>
            <Ui>List</Ui> gives each account a row, with its Pokémon wrapping beside it;{" "}
            <Ui>Cards</Ui> gives each account a card of the same width. Remembered on this device.
          </p>
        </HelpSection>

        <HelpSection title="Main Account">
          <p>
            The <Ui>Lucky with Main:</Ui> menu shows once you have a main account (set in an
            account&apos;s menu on Accounts), since trades with its lucky friends are guaranteed
            lucky:
          </p>
          <HelpList>
            <li>
              <Ui>Highlight</Ui> gives the main&apos;s lucky friends a gold border. It&apos;s on to
              start with and remembered on this device.
            </li>
            <li>
              <Ui>Show Only</Ui> shows only the main&apos;s lucky friends (not the main itself). It
              isn&apos;t remembered, and the button turns blue while it&apos;s on.
            </li>
          </HelpList>
        </HelpSection>

        <SortByHelp
          label="Sort Accounts By"
          own="Outbox Order"
          ownDefault
          count="Pokémon Count"
          countMeaning="how many Pokémon each account has on this page."
          shared="for both the Outbox and Bulk pages"
        />

        <SearchHelp
          example="(ash, misty) & lucky"
          tags="Shiny, Female, Lucky, Purified, XXS, XXL, Dynamax, Gigantamax, Background, Legendary, Mythical, Ultra Beast, Costume"
          finds="Text matches a Pokémon's name with its tags, its note, its dex number (“25” or “#25”), Legendary, Mythical, Ultra Beast or Costume, and the account's name, group, group tags and team."
          picks="Every chip widens the search here: Ash + Lucky shows all of Ash's Pokémon and every lucky one."
        />

        <NotesButtonHelp tab="Outbox" />
        <GroupFiltersHelp />
        <BulkAccountsHelp />

        <DraggingHelp
          handle="card"
          sortLabel="Sort Accounts By"
          own="Outbox Order"
          groupFilters
          extra=", while Show Only is on"
          note="In List view, drag an account by the part with its name."
        />

        <SideNavFilterHelp />
      </>
    ),
  };
}

/** Help for the Outbox's add / edit dialog. */
export function outboxPokemonHelp(bulk: boolean): HelpTopic {
  return {
    title: bulk ? "Bulk Pokémon" : "Outbox Pokémon",
    body: (
      <>
        <p>
          A Pokémon an account will send to your main account. <Ui>Add</Ui> or <Ui>Save</Ui> saves
          it; when editing, <Ui>Delete</Ui> removes it at once (with Undo for 8 seconds).
        </p>

        <HelpSection title="Fields">
          <HelpList>
            <li>
              <Ui>Account</Ui> and <Ui>Pokémon</Ui> (search by name, form or dex number). They
              can&apos;t be changed later, apart from its costume: add the other Pokémon as a new
              one instead.
            </li>
            <li>
              <Ui>Tags</Ui>: <Ui>Shiny</Ui>, <Ui>Female</Ui> (only for Pokémon that look different),{" "}
              <Ui>Lucky</Ui>, <Ui>Purified</Ui>, <Ui>XXS</Ui> or <Ui>XXL</Ui> (its size),{" "}
              <Ui>Dynamax</Ui> and <Ui>Gigantamax</Ui>. Shadow and Mega Pokémon can&apos;t be
              traded, so they aren&apos;t offered. <Ui>Background</Ui> shows only on one tagged
              without picking which, so you can turn it off.
            </li>
            <li>
              <Ui>Details</Ui>: level, IVs, CP, moves, background and <Ui>Costume</Ui> (for Pokémon
              that have costumes, which the search leaves out), like a battle party&apos;s. Picking
              a background adds the Background tag, which the page&apos;s search finds. With all
              three IVs, the level and CP fill each other in.
            </li>
            {bulk && (
              <li>
                <Ui>Level</Ui>: 1 to 51 in half steps. The same Pokémon at different levels stays
                apart.
              </li>
            )}
            <li>
              <Ui>Quantity</Ui>: 1 to 9,999.
            </li>
            <li>
              <Ui>Note</Ui>: up to 500 characters (IVs, an event, who it&apos;s for). It shows when
              you hover the Pokémon, and the search finds it.
            </li>
          </HelpList>
        </HelpSection>

        <HelpSection title="Same Pokémon Twice">
          <p>
            If the account already has this Pokémon with the same tags and details, the dialog says
            so. Adding adds to that count; if both have a note, yours goes under the one it has, on
            a new line (cut to 500 characters). Editing a Pokémon to match another combines the two
            the same way.
          </p>
        </HelpSection>
      </>
    ),
  };
}
