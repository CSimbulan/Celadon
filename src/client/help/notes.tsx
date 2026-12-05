// Help for the notes dialog every page opens from an account's note button.

import { EllipsisVertical } from "lucide-react";
import { HelpList, HelpSection, InlineIcon, Ui, type HelpTopic } from "./parts";

export const notesHelp: HelpTopic = {
  title: "Notes",
  body: (
    <>
      <p>
        One account&apos;s notes for the tab you opened them from: reminders of what to do on it.
        Everything saves as you go. Open notes also show on Home, and the Accounts tab&apos;s feed
        lists every note.
      </p>

      <HelpSection title="Writing">
        <HelpList>
          <li>
            <Ui>New Note</Ui>: up to 500 characters.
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
            <Ui>Add Note</Ui> saves it. The tags stay picked, so several notes in a row can share
            them.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Every Tab">
        <p>
          <Ui>Show notes from every tab</Ui> lists this account&apos;s notes from all tabs, each
          with its tab&apos;s name. It starts on when opened from Accounts and off elsewhere. Notes
          on a single Pokémon show only with that Pokémon (and in the Accounts feed).
        </p>
      </HelpSection>

      <HelpSection title="Each Note">
        <HelpList>
          <li>
            Tick <Ui>Done</Ui> when it&apos;s finished: it&apos;s crossed out and moves down.
          </li>
          <li>Click its tags to add or remove some.</li>
          <li>
            Its <InlineIcon icon={EllipsisVertical} /> menu has <Ui>Edit</Ui> (the text, due date
            and which tab it&apos;s on), <Ui>Mark High Priority</Ui> / <Ui>Mark Normal Priority</Ui>
            , and <Ui>Delete</Ui>, which asks first and can&apos;t be undone.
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
