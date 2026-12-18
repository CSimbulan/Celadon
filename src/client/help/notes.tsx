// Help for the notes dialog every page opens from an account's note button.

import { EllipsisVertical, Pin } from "lucide-react";
import { HelpList, HelpSection, InlineIcon, Ui, type HelpTopic } from "./parts";

export const notesHelp: HelpTopic = {
  title: "Notes",
  body: (
    <>
      <p>
        One account&apos;s notes for the tab (or part of a tab, like Outbox › Bulk) you opened them
        from: reminders of what to do on it. Everything saves as you go. Open notes also show on
        Home, and the Accounts tab&apos;s feed lists every note.
      </p>

      <HelpSection title="Writing">
        <p>
          <Ui>Add Note</Ui> opens a dialog with the note&apos;s fields. Clicking outside it, Escape
          or <Ui>Cancel</Ui> closes it and keeps what you typed for next time.
        </p>
        <HelpList>
          <li>
            <Ui>Note</Ui>: up to 500 characters.
          </li>
          <li>
            <Ui>High priority</Ui> puts it first, with a red flag and edge.
          </li>
          <li>
            <Ui>Tags</Ui>: pick any of your tags. <Ui>Edit Tags</Ui> in the list takes you to the
            Tags page to make or recolor them.
          </li>
          <li>
            <Ui>Due Date</Ui> and an hour (12 PM unless you pick another). It shows as “Finish by”,
            red once it&apos;s overdue, and Home lists notes due soon. <Ui>Clear</Ui> removes it.
          </li>
          <li>
            <Ui>Save</Ui> adds it. Where the dialog behind has its own Save (an Edit Party or a
            Pokémon&apos;s details), the note is saved straight away without it. The tags stay
            picked, so several notes in a row can share them.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Every Tab">
        <p>
          <Ui>Show notes from every tab</Ui> lists this account&apos;s notes from all tabs, each
          with its tab&apos;s name. It starts on when opened from Accounts and off elsewhere. Notes
          on a single party Pokémon count among that party&apos;s Battle notes and name their
          Pokémon.
        </p>
      </HelpSection>

      <HelpSection title="Each Note">
        <HelpList>
          <li>
            Tick <Ui>Done</Ui> when it&apos;s finished: it&apos;s crossed out and moves down.
          </li>
          <li>Click its tags to add or remove some.</li>
          <li>
            The <InlineIcon icon={Pin} /> button pins it to Currently Working On at the top of Home
            (click again to unpin). Ticking it done unpins it.
          </li>
          <li>
            Its <InlineIcon icon={EllipsisVertical} /> menu has <Ui>Edit</Ui> (the text, due date
            and where it is), <Ui>Mark High Priority</Ui> / <Ui>Mark Normal Priority</Ui>, and{" "}
            <Ui>Delete</Ui>, which asks first and can&apos;t be undone.
          </li>
          <li>
            Where it is: <Ui>Tab</Ui>, then <Ui>Sub-Tab</Ui> on Battle Parties (a party type) and
            the Outbox (Bulk), then <Ui>Pokémon</Ui> for one Pokémon in that party. A note gets
            these from where it&apos;s written; a new tab clears the sub-tab, and a new sub-tab
            clears the Pokémon.
          </li>
          <li>
            Where it is shows as links, such as “Battle Parties › Fire › Charizard”: each goes to
            that page for the note&apos;s account, and the Pokémon also opens its details.
          </li>
        </HelpList>
        <p>
          Order: open before done, High first, then the soonest due, then notes without a due date,
          newest first.
        </p>
      </HelpSection>

      <HelpSection title="Leaving">
        <p>
          If a note you were writing or editing isn&apos;t saved, leaving asks before throwing it
          away. Picking tags alone doesn&apos;t count.
        </p>
      </HelpSection>
    </>
  ),
};
