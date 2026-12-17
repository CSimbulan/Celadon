// Help for the Lucky Chart and each account's Lucky Pairs page.

import { Clover, X } from "lucide-react";
import { HelpList, HelpSection, InlineIcon, Ui, type HelpTopic } from "./parts";
import {
  BulkAccountsHelp,
  DraggingHelp,
  NotesButtonHelp,
  SearchHelp,
  SideNavFilterHelp,
  SortByHelp,
} from "./shared";

export const luckyChartHelp: HelpTopic = {
  title: "Lucky Chart",
  body: (
    <>
      <p>
        Which of your accounts are lucky friends with each other right now, so you know which trades
        are guaranteed lucky. Mark a pair when they become lucky friends, and unmark it once
        you&apos;ve made the lucky trade. The <Ui>Lucky</Ui> tab at the top opens it.
      </p>

      <HelpSection title="Table">
        <p>
          Every account against every other. Click a <InlineIcon icon={Clover} /> clover to mark
          that pair as lucky friends (it turns gold), and click it again to unmark them. The{" "}
          <Ui>Lucky</Ui> column counts each account&apos;s lucky friends, and the line above the
          table counts the pairs.
        </p>
        <HelpList>
          <li>Hover a column&apos;s name to see it in full, with its group.</li>
          <li>
            <Ui>Headers</Ui> sets how the column names run: <Ui>Horizontal</Ui>, <Ui>Diagonal</Ui>{" "}
            or <Ui>Vertical</Ui>. It&apos;s remembered on this device.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Cards">
        <p>
          <Ui>View</Ui> switches between <Ui>Table</Ui> and <Ui>Cards</Ui> (remembered on this
          device). Cards list each account&apos;s lucky friends, with the count and its open notes
          on top. The <InlineIcon icon={X} /> beside a friend unmarks the pair at once; marking new
          pairs is done in the table.
        </p>
        <p>
          <Ui>Hide duplicates</Ui> lists each pair only once, on whichever of its two cards comes
          first, and hides cards left empty. It isn&apos;t remembered, and dragging is off while
          it&apos;s on.
        </p>
      </HelpSection>

      <HelpSection title="Phones">
        <p>
          The table is too wide for a phone, so phones show one account at a time: pick it in{" "}
          <Ui>Account</Ui>, then tap <Ui>Lucky</Ui> / <Ui>Not lucky</Ui> beside each other account.
          Rows can&apos;t be dragged there.
        </p>
      </HelpSection>

      <HelpSection title="Many Accounts">
        <p>
          With a lot of accounts (more than about 60 rows of 60), the table would be too big to draw
          quickly, so larger screens show one account at a time too. Search for fewer accounts to
          get the table back.
        </p>
      </HelpSection>

      <SortByHelp
        own="Lucky Order"
        ownDefault={false}
        count="Lucky Friends"
        countMeaning="how many lucky friends each account has."
        shared="and each account's Lucky Pairs page uses it too"
      />

      <SearchHelp
        example="(ash, misty) & mystic"
        finds="Text matches an account's name, group, group tags, team, friend code (with or without spaces) and referral code."
        picks="Every chip widens the search. Only rows (and cards) are narrowed: every account stays a column, and on phones in the list."
      />

      <NotesButtonHelp
        tab="Lucky Chart"
        extra="In the table it's beside each name; cards show only the count."
      />

      <BulkAccountsHelp />

      <DraggingHelp
        handle="row"
        own="Lucky Order"
        extra=", while Hide duplicates is on"
        note="In Cards view, drag a card by its header instead."
      />

      <SideNavFilterHelp
        extra={
          <>
            <li>
              Filtered to a group, its accounts are the rows and every account stays a column.
            </li>
            <li>Filtered to one account, you get that account&apos;s own Lucky Pairs page.</li>
          </>
        }
      />
    </>
  ),
};

export const luckyPairsHelp: HelpTopic = {
  title: "Lucky Pairs",
  body: (
    <>
      <p>
        One account&apos;s lucky friends, and what each of them still needs from the Wishlist, so
        you can plan the lucky trades. <Ui>Lucky Chart</Ui> at the top goes back to the whole chart.
      </p>

      <HelpSection title="Still Needed">
        <p>
          The first row is what this account still needs: each Wishlist Pokémon with a box still on
          Needs or Replace. Below it, each lucky friend&apos;s row shows what that friend still
          needs.
        </p>
        <p>
          Click a box to move it on: Needs, Has, Replace (it has one, but a better one should
          replace it), Not Needed, then Needs again. It saves at once and is the same box as on the
          Wishlist. A Pokémon leaves the row once none of its boxes is Needs or Replace.
        </p>
      </HelpSection>

      <HelpSection title="Lucky Friends">
        <HelpList>
          <li>A friend&apos;s name opens their own Lucky Pairs page.</li>
          <li>
            The <InlineIcon icon={X} /> unmarks the pair at once (after you&apos;ve made the lucky
            trade).
          </li>
          <li>The note count is the friend&apos;s open Lucky Chart notes.</li>
          <li>
            <Ui>View</Ui> switches between <Ui>List</Ui> and <Ui>Cards</Ui>, remembered on this
            device.
          </li>
          <li>
            <Ui>Sort By</Ui> is the Lucky Chart&apos;s, so changing it here changes it there too.
            Friends can&apos;t be dragged on this page, and bulk accounts are always included.
          </li>
        </HelpList>
      </HelpSection>

      <SearchHelp
        example="(ash, misty) & lucky"
        tags="Shiny, Female, Lucky, Shadow, Purified, Dynamax, Gigantamax, Legendary, Mythical, Ultra Beast, Costume"
        finds="Text matches a Pokémon's name with its tags, its dex number (“25” or “#25”), Legendary, Mythical, Ultra Beast or Costume, and the account's name, group, group tags and team."
        picks="Account, group and team chips pick which friends show; tag and text chips pick Pokémon, in this account's row and in its friends'."
      />
    </>
  ),
};
