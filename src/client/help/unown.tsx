// Help for the Unown tab and its letter dialog.

import { HelpList, HelpSection, Ui, type HelpTopic } from "./parts";
import {
  BulkAccountsHelp,
  DraggingHelp,
  NotesButtonHelp,
  SearchHelp,
  SideNavFilterHelp,
  SortByHelp,
} from "./shared";

export const unownHelp: HelpTopic = {
  title: "Unown",
  body: (
    <>
      <p>
        Which of the 28 Unown letters (A to Z, then ! and ?) each account has. Each letter is kept
        separately for five kinds: Normal, Shiny, Lucky, XXL and XXS.
      </p>

      <HelpSection title="Show">
        <HelpList>
          <li>
            <Ui>Any</Ui>: a letter is gold if the account has it in any kind. Click a letter to open
            it and mark each kind it has.
          </li>
          <li>
            <Ui>Normal</Ui>, <Ui>Shiny</Ui>, <Ui>Lucky</Ui>, <Ui>XXL</Ui> or <Ui>XXS</Ui>: a letter
            is gold if the account has that kind, and clicking it marks or unmarks it at once.
          </li>
        </HelpList>
        <p>
          The choice starts on Any each visit. Hover a letter to see which kinds the account has.
        </p>
      </HelpSection>

      <HelpSection title="Missing">
        <p>
          The <Ui>Missing</Ui> column, and the line under the table, count the letters each account
          doesn&apos;t have in the kind shown. Home lists the accounts missing the fewest letters in
          any kind.
        </p>
      </HelpSection>

      <HelpSection title="Phones">
        <p>
          Phones show one account&apos;s letters at a time: pick it in <Ui>Account</Ui> (each one
          shows how many it&apos;s missing). Accounts can&apos;t be dragged there.
        </p>
      </HelpSection>

      <SortByHelp
        own="Unown Order"
        ownDefault={false}
        count="Letters Caught"
        countMeaning="how many letters each account has in any kind (0 to 28), whatever Show is set to."
      />

      <SearchHelp
        example="(ash, misty) & mystic"
        finds="Text matches an account's name, group, group tags, team, friend code (with or without spaces) and referral code."
        picks="Every chip widens the search: Ash + Misty shows both. Accounts that don't match are hidden."
      />

      <NotesButtonHelp tab="Unown" names="table" />
      <BulkAccountsHelp />
      <DraggingHelp handle="row" own="Unown Order" />
      <SideNavFilterHelp />
    </>
  ),
};

export const unownLetterHelp: HelpTopic = {
  title: "Unown Letters",
  body: (
    <>
      <p>
        One letter on one account. Click each kind the account has (<Ui>Normal</Ui>, <Ui>Shiny</Ui>,{" "}
        <Ui>Lucky</Ui>, <Ui>XXL</Ui>, <Ui>XXS</Ui>) so it turns gold; click it again to unmark it.
        Changes save as you go.
      </p>
      <p>
        To mark one kind across many letters faster, close this and pick that kind in <Ui>Show</Ui>:
        then clicking a letter marks it at once.
      </p>
    </>
  ),
};
