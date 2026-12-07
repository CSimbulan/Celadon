// Help for the Wishlist and its Edit Columns dialog.

import { ChevronLeft, ChevronRight, Minus, Plus, Trash2 } from "lucide-react";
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

export const wishlistHelp: HelpTopic = {
  title: "Wishlist",
  body: (
    <>
      <p>
        The Pokémon every account should have, and which accounts still need them. Each column is a
        Pokémon (with tags like Shiny) and a number of boxes, set in <Ui>Edit Columns</Ui>. A new
        Wishlist starts with seven legendaries; delete any you don&apos;t want.
      </p>

      <HelpSection title="Boxes">
        <p>Click a box to move it on, and it saves at once:</p>
        <HelpList>
          <li>
            <Ui>Needs</Ui>: an empty box. Every box starts here.
          </li>
          <li>
            <Ui>Has</Ui>: a check on green.
          </li>
          <li>
            <Ui>Replace</Ui>: ⇄ on gold; it has one, but a better one should replace it.
          </li>
          <li>
            <Ui>Not Needed</Ui>: a dash in a dashed box.
          </li>
        </HelpList>
        <p>
          Then back to Needs. <Ui>Needed</Ui> counts Needs and Replace boxes in the columns shown.
          The same boxes show on each account&apos;s Lucky Pairs page.
        </p>
      </HelpSection>

      <HelpSection title="Views">
        <p>
          <Ui>List</Ui> is a table of accounts against columns that scrolls sideways. <Ui>Cards</Ui>{" "}
          gives each account a card of only what it still needs; <Ui>Show finished Pokémon too</Ui>{" "}
          lists the rest as well (it isn&apos;t remembered). The view is remembered on this device.
        </p>
      </HelpSection>

      <SortByHelp
        own="Wishlist Order"
        ownDefault
        count="Pokémon Needed"
        countMeaning="each account's Needs and Replace boxes across every column."
      />

      <SearchHelp
        example="(ash, misty) & lucky"
        tags="Shiny, Lucky, Shadow, Purified, Dynamax, Gigantamax, Legendary, Mythical, Ultra Beast, Costume"
        finds="Text matches a column's Pokémon name with its tags, its dex number (“25” or “#25”), Legendary, Mythical, Ultra Beast or Costume, and the account's name, group, group tags and team."
        picks="Account, group and team chips pick the rows; tag and text chips pick the columns."
      />

      <NotesButtonHelp tab="Wishlist" />
      <GroupFiltersHelp />
      <BulkAccountsHelp />

      <DraggingHelp
        handle="row"
        own="Wishlist Order"
        groupFilters
        note="In Cards view, drag a card by its header."
      />

      <SideNavFilterHelp />
    </>
  ),
};

export const wishlistColumnsHelp: HelpTopic = {
  title: "Wishlist Columns",
  body: (
    <>
      <p>
        Each column is a Pokémon and how many of it every account should have. Changes save as you
        go.
      </p>

      <HelpSection title="Each Column">
        <HelpList>
          <li>
            <InlineIcon icon={Minus} />
            <InlineIcon icon={Plus} /> set how many boxes each account gets, from 1 to 10. Lowering
            it deletes the last box; if any account has it marked, you&apos;re asked first.
          </li>
          <li>
            <InlineIcon icon={ChevronLeft} />
            <InlineIcon icon={ChevronRight} /> move the column left or right.
          </li>
          <li>
            <InlineIcon icon={Trash2} /> deletes the column and every account&apos;s boxes for it,
            after asking.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Add Column">
        <p>
          Search for the <Ui>Pokémon</Ui> (name, form or dex number), pick its <Ui>Tags</Ui> (Shiny,
          Lucky, Shadow, Purified, Dynamax, Gigantamax) and the <Ui>Count</Ui>, then <Ui>Add</Ui>.
          The same Pokémon with different tags is a different column, so Shiny Mewtwo and Mewtwo can
          both be there. New columns go at the end; there can be 60 at most.
        </p>
      </HelpSection>
    </>
  ),
};
