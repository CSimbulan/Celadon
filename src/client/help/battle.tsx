// Help for Battle Parties: the grid, the type pages, and the party and Pokémon dialogs.

import { GripVertical, Import, Pencil, StickyNote, X } from "lucide-react";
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

const POKEMON_TAGS =
  "Shiny, Shadow, Purified, XXS, XXL, Mega, Dynamax, Gigantamax, Legendary, Mythical, Ultra Beast, Costume";
const POKEMON_FINDS =
  "Text matches a Pokémon's name with its tags (“shadow mewtwo”), its dex number (“25” or “#25”), Legendary, Mythical, Ultra Beast or Costume, and the account's name, group, group tags and team.";

/** Ranks and what needs work, said the same way on the grid and the type pages. */
function RanksHelp() {
  return (
    <HelpSection title="Ranks">
      <p>
        You rank each party yourself, from <Ui>S</Ui> (best) through <Ui>A</Ui>, <Ui>B</Ui>,{" "}
        <Ui>C</Ui> to <Ui>D</Ui>, in <Ui>Edit Party</Ui>. A party ranked C or D, or not ranked yet,
        needs work: Home lists them under Battle Parties.
      </p>
    </HelpSection>
  );
}

/** The colors on levels, IVs and borders. */
function ColorsHelp() {
  return (
    <HelpSection title="Colors">
      <HelpList>
        <li>Level: gold from 50, purple above 40, blue at exactly 40.</li>
        <li>
          IV percent (the three IVs out of 45): gold at 100%, purple at 98%, blue from 93%, orange
          at 91%.
        </li>
        <li>Each IV: gold at 15, purple at 14, blue at 13.</li>
        <li>A Pokémon&apos;s border takes its level&apos;s color.</li>
      </HelpList>
    </HelpSection>
  );
}

export const battlePartiesHelp: HelpTopic = {
  title: "Battle Parties",
  body: (
    <>
      <p>
        Your best attackers for each type, per account: a party of up to 6 Pokémon for each of the
        18 types (Normal last), plus a <Ui>Generic</Ui> party. Any Pokémon can go in any party. The
        grid shows every account&apos;s parties at once, and the line above it counts how many need
        work.
      </p>

      <HelpSection title="Grid">
        <HelpList>
          <li>
            Click a cell to edit that party (<Ui>+</Ui> when it&apos;s empty). Hover it to see its
            Pokémon listed.
          </li>
          <li>
            The letter is the party&apos;s rank (– when not ranked); a dashed border means not
            ranked yet.
          </li>
          <li>
            Click a type at the top to compare every account&apos;s party for that type on its own
            page.
          </li>
          <li>Hovering a type or an account&apos;s name lights up its column or row.</li>
          <li>The grid scrolls both ways; the types and names stay in place.</li>
        </HelpList>
      </HelpSection>

      <RanksHelp />

      <HelpSection title="Views">
        <p>
          <Ui>View</Ui> is remembered on this device:
        </p>
        <HelpList>
          <li>
            <Ui>Party Icons Large</Ui>: each Pokémon&apos;s picture with a border in its
            level&apos;s color, a shiny badge top right and a shadow or purified badge bottom left.
          </li>
          <li>
            <Ui>Party Icons Small</Ui>: smaller pictures on their level&apos;s color.
          </li>
          <li>
            <Ui>Compact</Ui>: just the rank letter.
          </li>
        </HelpList>
        <p>
          <Ui>Needs Work Only</Ui> fades every party ranked B or better (C, D and unranked stay). It
          isn&apos;t remembered. <Ui>Ratings</Ui> is a key to the rank letters.
        </p>
      </HelpSection>

      <ColorsHelp />

      <HelpSection title="Phones">
        <p>
          Phones show one account at a time: pick it in <Ui>Account</Ui>, then tap a party to edit
          it. The type badges under <Ui>Compare Accounts</Ui> open each type&apos;s page. Parties
          that would fade on the grid are hidden instead.
        </p>
      </HelpSection>

      <SortByHelp
        own="Battle Order"
        ownDefault
        count="Top-Rated Parties"
        countMeaning="how many of an account's parties are ranked S or A."
        shared="separately from the type pages (they share Battle Order but have their own Sort By)"
      />

      <SearchHelp
        example="(ash, misty) & lucky"
        tags={POKEMON_TAGS}
        finds={POKEMON_FINDS}
        picks="Account, group and team chips pick accounts; tag and text chips pick Pokémon, so Ash + “mewtwo” is Ash's Mewtwo. Accounts with no matching Pokémon are left out (unless a chip picked them), and parties without one fade."
      />

      <NotesButtonHelp
        tab="Battle Parties"
        names="table"
        extra="Here they're all the account's Battle notes, each showing its party type; one written here is on no type. A party's own notes are in Edit Party."
      />

      <BulkAccountsHelp />

      <DraggingHelp
        handle="row"
        own="Battle Order"
        note="Battle Order is the same on the grid and every type page."
      />

      <SideNavFilterHelp />
    </>
  ),
};

/** Help for one type's page ("Fire Parties"). */
export function battleTypeHelp(typeLabel: string): HelpTopic {
  return {
    title: `${typeLabel} Parties`,
    body: (
      <>
        <p>
          Every account&apos;s {typeLabel} party side by side, with each Pokémon&apos;s details.{" "}
          <Ui>All Types</Ui> goes back to the grid, and the type badges under the heading switch to
          another type.
        </p>

        <HelpSection title="Account Cards">
          <p>
            Each card&apos;s header shows the account, the party&apos;s rank, and a{" "}
            <InlineIcon icon={Pencil} /> button that opens <Ui>Edit Party</Ui> (its badge counts the
            account&apos;s open Battle Parties notes).
          </p>
        </HelpSection>

        <HelpSection title="Pokémon Cards">
          <HelpList>
            <li>
              The picture, with its background if it has one and its types in the corner; shiny,
              shadow or purified badges top left, its size (XXS or XXL) at the picture&apos;s bottom
              left, and its open notes top right. A Max Pokémon has the Dynamax or Gigantamax symbol
              in the top right, behind everything else.
            </li>
            <li>
              Level and CP. If you didn&apos;t enter the CP, it&apos;s worked out from the level,
              IVs and the Pokémon&apos;s base stats.
            </li>
            <li>IV percent and the three IVs (Attack / Defense / HP).</li>
            <li>The fast move and both charged moves, with their types (– when not set).</li>
          </HelpList>
          <p>
            Click a Pokémon to edit its details and notes, or an <Ui>Empty</Ui> slot to add one (it
            goes after the others). Drag a Pokémon onto another to reorder the party; this works
            even while searching.
          </p>
        </HelpSection>

        <ColorsHelp />
        <RanksHelp />

        <SortByHelp
          own="Battle Order"
          ownDefault
          count="Party Rank"
          countMeaning={`this ${typeLabel} party's rank, S highest and unranked lowest.`}
          shared="one choice for every type page"
        />

        <SearchHelp
          example="(ash, misty) & lucky"
          tags={POKEMON_TAGS}
          finds={POKEMON_FINDS}
          picks="Account, group and team chips pick accounts; tag and text chips pick Pokémon. Accounts whose party has no match are left out (unless a chip picked them), and Pokémon that don't match fade."
        />

        <GroupFiltersHelp />
        <BulkAccountsHelp />

        <DraggingHelp
          handle="card"
          own="Battle Order"
          groupFilters
          note="Battle Order is the same here and on the grid."
        />

        <SideNavFilterHelp />
      </>
    ),
  };
}

export const editPartyHelp: HelpTopic = {
  title: "Edit Party",
  body: (
    <>
      <p>
        One account&apos;s party for one type: up to 6 Pokémon, their tags and details, and the
        party&apos;s rank. The party saves when you press <Ui>Save</Ui>; <Ui>Cancel</Ui>, Escape or
        clicking outside leaves it as it was, after asking if you&apos;ve changed something.
      </p>

      <HelpSection title="Rating">
        <p>
          <Ui>Not Rated</Ui>, or <Ui>S</Ui> (best) to <Ui>D</Ui>. C, D and Not Rated count as
          needing work.
        </p>
      </HelpSection>

      <HelpSection title="Pokémon">
        <HelpList>
          <li>
            <Ui>Add Pokémon</Ui> searches every Pokémon by name, form or dex number, and forgives
            small typos in longer names. Tick <Ui>Only Fire type</Ui> (the party&apos;s own type) to
            list only that type&apos;s Pokémon. Costumes aren&apos;t listed: pick the Pokémon, then
            its costume in <Ui>Details</Ui>.
          </li>
          <li>
            <InlineIcon icon={Import} /> <Ui>Import Pokémon</Ui> copies Pokémon from another of this
            account&apos;s parties (shown when one has Pokémon). Pick the <Ui>Party</Ui>, tick the
            Pokémon to bring, and <Ui>Add</Ui> puts copies after this party&apos;s own, with the
            same tags and details. Ones already in this party start unticked, and only as many as
            fit start ticked. The other party stays as it is, and notes on its Pokémon stay there.
            Like any change here, nothing saves until <Ui>Save</Ui>.
          </li>
          <li>
            Tags: <Ui>Shiny</Ui> and <Ui>Female</Ui> (which change only the picture; Female is only
            offered for Pokémon that look different), <Ui>Shadow</Ui>, <Ui>Purified</Ui>,{" "}
            <Ui>XXS</Ui> or <Ui>XXL</Ui> (its size), <Ui>Mega</Ui>, <Ui>Dynamax</Ui> and{" "}
            <Ui>Gigantamax</Ui>. Mega and Gigantamax show their own picture when there is one.
            Picking one switches off any it can&apos;t go with: Shadow can&apos;t be Purified or
            Mega, Mega can&apos;t be Dynamax or Gigantamax, and Dynamax and Gigantamax rule each
            other out, as do XXS and XXL.
          </li>
          <li>
            <InlineIcon icon={StickyNote} /> opens that Pokémon&apos;s own notes, with the count of
            open ones beside it. For a Pokémon you&apos;ve just added, its notes are kept until you
            save the party, and saved with it.
          </li>
          <li>
            Drag <InlineIcon icon={GripVertical} /> to change a Pokémon&apos;s place in the party
            (press and hold it on a phone, or focus it, press Space, move with the arrow keys and
            press Space again). <InlineIcon icon={X} /> removes it.
          </li>
          <li>
            <Ui>Details</Ui> opens its level, IVs, CP, moves, background and costume (the
            Pokémon&apos;s own ? on the type page explains them).
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Notes">
        <p>
          This party&apos;s notes: one written here is on its type (Battle Parties › Fire), and the
          pencil&apos;s count is of these. <Ui>Add Note</Ui> opens a dialog to write one. Notes save
          as soon as you add or change them, without the party&apos;s Save. Notes on one Pokémon in
          this party are listed and counted here too, each naming its Pokémon, and also show on that
          Pokémon&apos;s card.
        </p>
      </HelpSection>
    </>
  ),
};

/** Help for one party Pokémon's notes, opened from its notes button in Edit Party. */
export const pokemonNotesHelp: HelpTopic = {
  title: "Pokémon Notes",
  body: (
    <>
      <p>
        Notes on one Pokémon in this party. <Ui>Add Note</Ui> opens a dialog to write one; it&apos;s
        on the party&apos;s type (Battle Parties › Fire) and names this Pokémon. Notes save as soon
        as you add or change them, without the party&apos;s <Ui>Save</Ui>, so there&apos;s only{" "}
        <Ui>Exit</Ui>.
      </p>
      <p>
        A Pokémon you&apos;ve just added isn&apos;t in the saved party yet, so its notes are listed
        here and saved when you <Ui>Save</Ui> the party. Until then, <InlineIcon icon={X} /> takes
        one off the list, and leaving the party without saving loses them (it asks first).
      </p>
      <p>
        They&apos;re also listed in the party&apos;s notes and counted on the Pokémon&apos;s card on
        the type page.
      </p>
    </>
  ),
};

/** Help for the Choose Costume chart, opened from a Pokémon's Costume button. */
export const costumeHelp: HelpTopic = {
  title: "Choose Costume",
  body: (
    <>
      <p>
        Every costume the game has for this Pokémon, each with its picture (shiny when the Pokémon
        is tagged Shiny). Click one to pick it: the Pokémon becomes that costume form, with its own
        name, picture and the Costume tag. <Ui>No Costume</Ui> (first) turns it back to its plain
        form. The one picked now is outlined.
      </p>
      <p>
        Type in the search box to find a costume by name (&ldquo;hat&rdquo;, &ldquo;2019&rdquo;).{" "}
        <Ui>Exit</Ui> closes it without changing anything.
      </p>
    </>
  ),
};

/** Help for one Pokémon's dialog, from a type page; `adding` when opened from an Empty slot. */
export function pokemonDetailsHelp(adding: boolean): HelpTopic {
  return {
    title: adding ? "Add Pokémon" : "Pokémon Details",
    body: (
      <>
        <p>
          {adding
            ? "Adds a Pokémon to this party (after the others), with its details and a note."
            : "One Pokémon in a party: its tags, level, IVs, CP, moves, background, costume and its own notes."}{" "}
          The details save when you press <Ui>Save</Ui>.
        </p>

        {adding && (
          <HelpSection title="Finding It">
            <p>
              Search by name, form or dex number (“25” or “#25”). Small typos are forgiven in names
              of 5 letters or more. Every type is listed; tick <Ui>Only Fire type</Ui> (the
              party&apos;s own type) to list only that type. The first search can take up to a
              minute while the Pokémon service wakes up. Costumes aren&apos;t listed: pick the
              Pokémon, then its <Ui>Costume</Ui>.
            </p>
          </HelpSection>
        )}

        <HelpSection title="Tags">
          <p>
            <Ui>Shiny</Ui>, <Ui>Female</Ui> (only for Pokémon that look different), <Ui>Shadow</Ui>,{" "}
            <Ui>Purified</Ui>, <Ui>XXS</Ui> or <Ui>XXL</Ui> (its size), <Ui>Mega</Ui>,{" "}
            <Ui>Dynamax</Ui> and <Ui>Gigantamax</Ui>. Shiny, Female, Mega and Gigantamax change the
            picture when there&apos;s one for it. Tags that can&apos;t go together switch each other
            off.
          </p>
        </HelpSection>

        <HelpSection title="Stats">
          <HelpList>
            <li>Level goes from 1 to 51 in half steps; each IV from 0 to 15.</li>
            <li>
              With all three IVs entered, type the level or the CP and the other is worked out. A
              number you typed yourself is never changed.
            </li>
            <li>
              If the four don&apos;t add up, a red note says so. It&apos;s only a warning: you can
              still save.
            </li>
          </HelpList>
        </HelpSection>

        <HelpSection title="Moves">
          <p>
            Pick the <Ui>Fast Move</Ui>, <Ui>Charged Move</Ui> and <Ui>Second Charged Move</Ui> from
            the Pokémon&apos;s own moves, with their types; Elite TM moves are marked. The second
            charged move needs a first.
          </p>
        </HelpSection>

        <HelpSection title="Background">
          <p>
            Search the location cards and special backgrounds by name. Picking one shows it behind
            the Pokémon&apos;s picture and adds the Background tag.
          </p>
        </HelpSection>

        <HelpSection title="Costume">
          <p>
            Only for Pokémon the game dresses up (Pikachu&apos;s hats, for one). Click it to see
            every costume with its picture; picking one turns the Pokémon into that costume form,
            with its own name and picture and the Costume tag. <Ui>No Costume</Ui> there, or the{" "}
            <InlineIcon icon={X} /> beside it, turns it back.
          </p>
        </HelpSection>

        <HelpSection title="Notes">
          <p>
            {adding
              ? "Add Note opens a dialog to write one; its Save puts it in a list here (the X removes one). They're created with the Pokémon when you press Save."
              : "Notes on this one Pokémon. Add Note opens a dialog to write one. They save as soon as you add or change them, without the details' Save. Its card shows how many are open."}{" "}
            To remove the Pokémon from the party, use <Ui>Edit Party</Ui>.
          </p>
        </HelpSection>
      </>
    ),
  };
}
