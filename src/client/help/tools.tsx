import { HelpList, HelpSection, Ui, type HelpTopic } from "./parts";
import { BulkAccountsHelp, CheckOffAccountsHelp, SearchHelp, SideNavFilterHelp } from "./shared";

export const toolsHelp: HelpTopic = {
  title: "Tools",
  body: (
    <>
      <p>
        Tools are smaller pages for things you don&apos;t need every day. Open one here, or from{" "}
        <Ui>Tools</Ui> at the end of the top bar (on a phone, at the bottom of the page dropdown).
      </p>
      <HelpList>
        <li>
          <Ui>Rising Star Tracker</Ui>: check off the raid bosses each account has beaten, for the
          Rising Star medal.
        </li>
      </HelpList>
    </>
  ),
};

export const risingStarHelp: HelpTopic = {
  title: "Rising Star Tracker",
  body: (
    <>
      <p>
        The game&apos;s Rising Star medal counts the different raid bosses you&apos;ve beaten. This
        page keeps a checklist for each account. Changes save as you go.
      </p>

      <HelpSection title="Current Bosses">
        <p>
          The columns are the bosses in raids now, from 5-Star down to 1-Star, then the Shadow ones.
          Click a box to check that boss for that account; click it again to uncheck it.{" "}
          <Ui>Raided</Ui> counts how many of them the account has.
        </p>
        <p>
          Click a boss at the top of its column to check it off for many accounts at once. You pick
          which ones, and the ones you leave out are remembered for next time.
        </p>
        <HelpList>
          <li>
            Every version is a boss of its own: Onix, Shadow Onix, a regional form and a Mega each
            have their own box.
          </li>
          <li>
            The list comes from LeekDuck.com and changes when a rotation starts in Eastern Time (New
            York), so elsewhere it can be a few hours early or late. If it&apos;s an older list, the
            page says it&apos;s checking for a newer one and updates by itself.
          </li>
          <li>What you&apos;ve checked is kept when a boss leaves.</li>
        </HelpList>
      </HelpSection>

      <HelpSection title="One Account">
        <p>
          Click an account&apos;s name to open its own page. The current bosses are cards there:
          click one to check it.
        </p>
        <HelpList>
          <li>
            <Ui>All Raided Pokémon</Ui> has every boss you&apos;ve checked, in raids now or not, in
            Pokédex order. Click one to take it off; <Ui>Undo</Ui> puts it back.
          </li>
          <li>
            <Ui>Add Pokémon</Ui> is for older raids: search for the Pokémon, pick a costume or{" "}
            <Ui>Shadow</Ui>, <Ui>Mega</Ui> or <Ui>Primal</Ui> if it has them, then <Ui>Add</Ui>.
          </li>
          <li>
            <Ui>Rising Star Medal</Ui> is the number you entered on the Medals tab. The two
            aren&apos;t linked: the medal in the game may not count Shadow or Mega versions
            separately.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Sort By">
        <p>
          <Ui>Sort By</Ui> picks the order of the accounts: <Ui>Same as Accounts</Ui> (the default),{" "}
          <Ui>Name</Ui>, <Ui>Team</Ui>, <Ui>Group</Ui>, <Ui>Level</Ui> or <Ui>Raided Bosses</Ui>{" "}
          (how many of the current ones each has). This page has no order of its own to drag. Your
          choice is remembered on this device.
        </p>
      </HelpSection>

      <SearchHelp
        example="(ash, misty) & mystic"
        finds="Text matches an account's name, group, group tags, team, friend code (with or without spaces) and referral code."
        picks="Every chip widens the search: Ash + Misty shows both. Accounts that don't match are hidden."
      />
      <BulkAccountsHelp />
      <SideNavFilterHelp />
    </>
  ),
};

export const checkOffBossHelp: HelpTopic = {
  title: "Check Off Boss",
  body: (
    <>
      <p>
        Checks one raid boss for many accounts at once. It only checks: to uncheck one, click its
        box in the table.
      </p>
      <CheckOffAccountsHelp undo="It unchecks only the accounts that were just checked." />
    </>
  ),
};
