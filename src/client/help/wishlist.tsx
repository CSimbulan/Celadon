// Help for the Wishlist, its Edit Columns dialog and its New Page / Edit Page dialog.

import { GripVertical, Minus, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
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

      <HelpSection title="Pages">
        <p>
          <Ui>Page</Ui> switches between <Ui>All Columns</Ui> and pages of your own. A page is a
          saved filter: it shows the columns that match any part of it (a column tag, a Pokémon tag
          like Shiny or Legendary, one column, or text), in an order of its own. Each page has its
          own address, and the side nav&apos;s account filter works on it too.
        </p>
        <HelpList>
          <li>
            <Ui>New Page</Ui> makes one; <Ui>Edit Page</Ui> (on a page) renames it, changes its
            filter or deletes it. Deleting a page keeps its columns and boxes.
          </li>
          <li>Columns added in Edit Columns while on a page are put on that page.</li>
        </HelpList>
      </HelpSection>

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
        <p>
          A column&apos;s own name shows instead of the Pokémon&apos;s, and{" "}
          <InlineIcon icon={StickyNote} /> means it has a note: point at the column to read it.
        </p>
      </HelpSection>

      <HelpSection title="Sort Pokémon By">
        <p>
          <Ui>Sort Pokémon By</Ui> orders the columns (<Ui>Sort Accounts By</Ui> orders the rows):
        </p>
        <HelpList>
          <li>
            <Ui>Your Order</Ui> (the default): the order you drag them into. Each page has its own;
            columns a page hasn&apos;t placed yet come after, in the All Columns order.
          </li>
          <li>
            <Ui>Pokédex Number</Ui>, <Ui>Name</Ui>, <Ui>Pokémon Needed</Ui> (Needs and Replace boxes
            of the accounts shown) and <Ui>Box Count</Ui>, each <Ui>Ascending</Ui> or{" "}
            <Ui>Descending</Ui>.
          </li>
        </HelpList>
        <p>
          In List view, drag a column by its header (on a phone, press and hold it first), or focus
          the header and use Space, the arrow keys and Space again. Dragging while sorted another
          way saves the order shown as Your Order and switches to it. Dragging is off while the
          search picks columns. The choice is remembered on this device.
        </p>
      </HelpSection>

      <HelpSection title="Views">
        <p>
          <Ui>List</Ui> is a table of accounts against columns that scrolls both ways; the column
          headers and account names stay in place. <Ui>Cards</Ui> gives each account a card of only
          what it still needs; <Ui>Show finished Pokémon too</Ui> lists the rest as well (it
          isn&apos;t remembered). The view is remembered on this device.
        </p>
      </HelpSection>

      <SortByHelp
        label="Sort Accounts By"
        own="Wishlist Order"
        ownDefault
        count="Pokémon Needed"
        countMeaning="each account's Needs and Replace boxes across every column."
      />

      <SearchHelp
        example="(ash, misty) & lucky"
        tags="Shiny, Female, Lucky, Shadow, Purified, Dynamax, Gigantamax, Legendary, Mythical, Ultra Beast, Costume, and your column tags"
        finds="Text matches a column's Pokémon name with its tags, its own name, note and column tags, its dex number (“25” or “#25”), Legendary, Mythical, Ultra Beast or Costume, and the account's name, group, group tags and team."
        picks="Account, group and team chips pick the rows; tag, column tag and text chips pick the columns."
      />

      <NotesButtonHelp tab="Wishlist" names="table" />
      <GroupFiltersHelp />
      <BulkAccountsHelp />

      <DraggingHelp
        handle="row"
        sortLabel="Sort Accounts By"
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
        Each column is a Pokémon and how many of it every account should have. On a page, the list
        is that page&apos;s columns in its own order. Changes save as you go.
      </p>

      <HelpSection title="Each Column">
        <HelpList>
          <li>
            Drag <InlineIcon icon={GripVertical} /> to change the order (or focus it, press Space,
            move with the arrow keys and press Space again). On a page this is the page&apos;s own
            order.
          </li>
          <li>
            <InlineIcon icon={Minus} />
            <InlineIcon icon={Plus} /> set how many boxes each account gets, from 1 to 10. Lowering
            it deletes the last box; if any account has it marked, you&apos;re asked first.
          </li>
          <li>
            <InlineIcon icon={Pencil} /> edits the column: its <Ui>Pokémon</Ui>,{" "}
            <Ui>Pokémon Tags</Ui>, <Ui>Name</Ui>, <Ui>Note</Ui> and <Ui>Column Tags</Ui>. A new
            Pokémon keeps every account&apos;s boxes.
          </li>
          <li>
            <InlineIcon icon={Trash2} /> deletes the column and every account&apos;s boxes for it,
            after asking.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Add Column">
        <p>
          Search for the <Ui>Pokémon</Ui> (name, form or dex number), pick its <Ui>Pokémon Tags</Ui>{" "}
          (Shiny, Female for Pokémon that look different, Lucky, Shadow, Purified, Dynamax,
          Gigantamax) and the <Ui>Count</Ui>, then <Ui>Add</Ui>. Costumes aren&apos;t in the search:
          for a Pokémon that has them, pick one in <Ui>Costume</Ui>. <Ui>Name</Ui> (shown instead of
          the Pokémon&apos;s), <Ui>Note</Ui> (shown on hover) and <Ui>Column Tags</Ui> are optional.
          The same Pokémon with different tags is a different column, so Shiny Mewtwo and Mewtwo can
          both be there. New columns go at the end; there can be 60 at most. Added on a page, a
          column is put on that page.
        </p>
      </HelpSection>

      <HelpSection title="Column Tags">
        <p>
          Your own tags for columns, such as Legendary or Trade Bait, each with a name and color.{" "}
          <Ui>New Tag</Ui> makes one; <Ui>Edit</Ui> renames or recolors it; <Ui>Delete</Ui> takes it
          off every column and out of every page&apos;s filter. Pages and the search can pick
          columns by them.
        </p>
      </HelpSection>
    </>
  ),
};

export const wishlistPageHelp: HelpTopic = {
  title: "Wishlist Pages",
  body: (
    <>
      <p>
        A page shows some of your columns, picked by a filter, in an order of its own. Use it for a
        list you check often, such as your shiny legendaries.
      </p>
      <HelpSection title="Fields">
        <HelpList>
          <li>
            <Ui>Name</Ui>: what the Page dropdown and the heading call it.
          </li>
          <li>
            <Ui>Show Columns With</Ui>: pick column tags, Pokémon tags (Shiny, Legendary…), single
            columns, or type text (it can use , for or, &amp; for and, and brackets). A column shows
            when any of them matches it; with none, every column shows. The list underneath shows
            which columns it picks.
          </li>
        </HelpList>
      </HelpSection>
      <HelpSection title="Order">
        <p>
          Drag columns on the page (or in Edit Columns there) to set its own order. Columns it
          hasn&apos;t placed yet, such as new ones, come after in the All Columns order.
        </p>
      </HelpSection>
      <HelpSection title="Delete Page">
        <p>Deletes the page and its order, after asking. Its columns and boxes stay.</p>
      </HelpSection>
    </>
  ),
};
