// Help for the Gyms tab and its add / edit dialog.

import { Copy, Pencil, Plus, X } from "lucide-react";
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

export const gymsHelp: HelpTopic = {
  title: "Gyms",
  body: (
    <>
      <p>
        Where each account has a Pokémon in a gym, and for how long. An account can hold up to 20
        gyms at a time, as in the game.
      </p>

      <HelpSection title="Each Gym">
        <HelpList>
          <li>
            Its name (if you gave one) and coordinates; <InlineIcon icon={Copy} /> copies the
            coordinates to paste into a map.
          </li>
          <li>
            When the Pokémon went in, and how long it&apos;s been there as days:hours:minutes (hover
            it for the long form). It counts up each minute.
          </li>
          <li>
            <InlineIcon icon={Pencil} /> edits it. <InlineIcon icon={X} /> removes it at once (when
            the Pokémon comes home); <Ui>Undo</Ui> at the bottom of the screen puts it back for 8
            seconds.
          </li>
        </HelpList>
        <p>Gyms are listed oldest first. Home lists the ones held longest.</p>
      </HelpSection>

      <HelpSection title="Adding">
        <p>
          <Ui>Add Gym</Ui> at the end of a card adds one to that account. The{" "}
          <InlineIcon icon={Plus} /> on a group&apos;s label adds the same gym to every account of
          that group shown on the page, skipping any that already have it or are full.
        </p>
      </HelpSection>

      <SortByHelp
        own="Gym Order"
        ownDefault
        count="Gym Count"
        countMeaning="how many gyms each account has."
      />

      <SearchHelp
        example="(ash, misty) & gym"
        finds="Text matches gym names and coordinates, and an account's name, group, group tags, team, friend code and referral code."
        picks="Each gym is offered as a Gym chip too. Every chip widens the search."
      />

      <NotesButtonHelp tab="Gyms" />
      <GroupFiltersHelp />
      <BulkAccountsHelp />
      <DraggingHelp handle="card" own="Gym Order" groupFilters />
      <SideNavFilterHelp />
    </>
  ),
};

/** Help for adding a gym (to an account or a whole group), or editing one (`editing`). */
export function gymHelp(editing: boolean): HelpTopic {
  return {
    title: editing ? "Edit Gym" : "Add Gym",
    body: (
      <>
        <p>
          {editing
            ? "Change a gym's place, name or the time the Pokémon went in."
            : "Record a gym an account (or every shown account of a group) has a Pokémon in."}
        </p>

        <HelpSection title="Coordinates">
          <p>
            Type or paste the coordinates (“43.6532, -79.3832”, with a comma or spaces; “43.6532° N,
            79.3832° W” and Google Maps&apos; 43°39&apos;11.5&quot;N 79°22&apos;59.5&quot;W work
            too), or paste a full Google Maps link from the browser&apos;s address bar: the
            place&apos;s pin is used if the link has one, otherwise the spot it points to or the
            map&apos;s center. A link to a named place also fills an empty <Ui>Gym Name</Ui>. The
            line under the box shows the coordinates it found.
          </p>
          <p>
            Short share links (maps.app.goo.gl) don&apos;t contain the coordinates: open one first
            and copy the full address instead.
          </p>
        </HelpSection>

        {!editing && (
          <HelpSection title="Copy From">
            <p>
              Pick a gym already on another account to fill in its coordinates and name, for when
              several accounts are in the same gym.
            </p>
          </HelpSection>
        )}

        <HelpSection title="Name">
          <p>
            <Ui>Gym Name</Ui> is optional, up to 50 characters. Without one, the coordinates are
            shown.
          </p>
        </HelpSection>

        <HelpSection title="Date Added">
          <p>
            The date and time the Pokémon went in, which the time in the gym counts from. It
            can&apos;t be in the future; <Ui>Now</Ui> sets it to now.
          </p>
        </HelpSection>

        <HelpSection title="Limits">
          <p>
            An account can&apos;t have the same gym twice, and holds 20 at most.
            {editing
              ? ""
              : " Accounts that already have this gym, or are full, are named before you add and skipped."}
          </p>
        </HelpSection>
      </>
    ),
  };
}
