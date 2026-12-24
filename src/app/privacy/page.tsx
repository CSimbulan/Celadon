import type { Metadata } from "next";
import { LegalHeading, LegalPage } from "@/client/components/LegalPage";
import { contactEmail } from "@/server/env";

export const metadata: Metadata = { title: "Privacy Policy" };

// Read CONTACT_EMAIL when the page is requested, so setting it doesn't need a rebuild.
export const dynamic = "force-dynamic";

/** Bump when the text changes in substance (shown under the title). */
const UPDATED = "December 23, 2026";

/**
 * What Celadon stores, why, who else handles it, and people's rights under Canada's PIPEDA.
 * Keep it true to the code: update it when what's stored, the cookies, or the providers change.
 */
export default function PrivacyPage() {
  const email = contactEmail();
  const mail = <a href={`mailto:${email}`}>{email}</a>;
  return (
    <LegalPage title="Privacy Policy" updated={UPDATED}>
      <p>
        Celadon is a dashboard for keeping track of your own Pokémon GO accounts. It&apos;s run from
        Canada and isn&apos;t affiliated with Niantic, Nintendo, The Pokémon Company or Game Freak.
        This policy explains what Celadon keeps about you, why, and what you can do about it. If you
        have a question, write to {mail}.
      </p>

      <LegalHeading>What we collect</LegalHeading>
      <p>
        <strong>Your account.</strong> Your name and email address. If you sign up with an email and
        password, we store a scrambled form of the password (a scrypt hash), never the password
        itself. If you sign in with Google, we receive your name, email address and profile picture
        from Google. We record whether your email address is confirmed and which ways you sign in,
        and whether the sign-up form&apos;s hidden anti-spam field (which people never see) was
        filled in.
      </p>
      <p>
        <strong>What you enter.</strong> The Pokémon GO account details you add to Celadon, such as
        trainer names, teams, levels, friend codes, referral codes, item counts (raid passes, Max
        Particles, coins, Rare Candy and Rare Candy XL, and when you last changed them), whether
        each is a bulk account or a favorite and which is your main account, the groups you put them
        in (with their names, tags, colors and favorites), your notes (with their due dates, where
        each one is, such as a tab, a party type or one Pokémon, and the tags you put on them, which
        have the names and colors you choose) and your tracker entries (each Pokémon with its form
        or costume, its tags such as shiny or female, and its details, and when you last saved each
        account&apos;s medal progress), including the raid bosses you check off for each account,
        the gyms you record (their map coordinates, the names you give them and when your Pokémon
        went in) and your Wishlist columns (with the names, notes and column tags you give them) and
        Wishlist pages (their names, filters and column order). We also keep your Home settings:
        which sections, tabs and tags your Home page shows, and your Currently Working On boards
        (their names and filters) with which notes you pinned to each, in your order. Celadon never
        asks for your Pokémon GO passwords; please don&apos;t put them in notes.
      </p>
      <p>
        <strong>Feedback you send.</strong> When you use Send Feedback, what you write is emailed to
        us with your name, email address and account ID, the page you came from, and technical
        details: your browser and device, window size, color theme, which version of Celadon you
        were using, and whether a hidden anti-spam field was filled in. It&apos;s kept in our inbox,
        not in Celadon&apos;s database.
      </p>
      <p>
        <strong>Security records.</strong> To keep accounts safe we briefly keep:
      </p>
      <ul>
        <li>
          a scrambled copy of each confirmation and password-reset link we email you, until
          it&apos;s used or expires (24 hours at most);
        </li>
        <li>a count of wrong passwords entered for an email address, for 15 minutes;</li>
        <li>
          a count of sign-ups and password-reset requests from each network (IP) address, for one
          hour, to stop automated abuse;
        </li>
        <li>a count of the feedback each account sends, for one hour.</li>
      </ul>
      <p>
        <strong>Server logs.</strong> Our hosting provider records technical details of requests,
        such as IP addresses, the pages requested and errors, for a limited time. We use them to
        keep the service running and to investigate problems.
      </p>
      <p>
        We don&apos;t collect payment details, we don&apos;t use advertising or analytics trackers,
        and we don&apos;t buy information about you from anyone.
      </p>

      <LegalHeading>Cookies</LegalHeading>
      <p>
        Celadon uses only the cookies its sign-in system needs to keep you signed in and to protect
        the sign-in forms. The site can&apos;t work without them. There are no advertising or
        third-party tracking cookies.
      </p>
      <p>
        Your browser also remembers display choices on each device: your color theme, how each page
        is sorted and viewed (for example List or Cards), whether bulk accounts are shown, and what
        the side menu has open or hidden. It also notes the time of your latest edit, so that a page
        opened right after it shows the new value. All of this stays in your browser&apos;s storage
        and is never sent to us.
      </p>

      <LegalHeading>How we use it</LegalHeading>
      <ul>
        <li>to run Celadon: show you your accounts and save your changes;</li>
        <li>
          to email you about your account: confirming your email address and resetting your
          password. We don&apos;t send marketing email;
        </li>
        <li>to read and answer feedback you send;</li>
        <li>to protect accounts and the service from misuse;</li>
        <li>to fix problems and improve the service.</li>
      </ul>
      <p>We don&apos;t sell or rent your information, and we don&apos;t use it for advertising.</p>

      <LegalHeading>Who can see your information</LegalHeading>
      <p>
        Your Celadon data is private to you: other Celadon users can&apos;t see it. Companies that
        run parts of the service handle it only to provide their service to Celadon:
      </p>
      <ul>
        <li>Vercel, which hosts the website (United States);</li>
        <li>MongoDB Atlas, which stores the database (United States);</li>
        <li>Brevo, which sends our emails, including feedback you send (European Union);</li>
        <li>Google, only if you choose to sign in with it.</li>
      </ul>
      <p>
        Pokémon information (names, types and images) and the current raid bosses, which it reads
        from LeekDuck.com, come from our own Pokémon data service; none of your information is sent
        to either. Your information is stored and processed outside Canada, where it may be
        accessible to courts and authorities under local law. We may also disclose information when
        the law requires it.
      </p>

      <LegalHeading>How long we keep it</LegalHeading>
      <p>
        We keep your account and what you enter until you delete your account (Settings, Delete
        Account) or ask us to. The security records above expire on their own. Deleting an account
        removes its information from the live database straight away; backups held by our database
        provider expire on their own schedule.
      </p>

      <LegalHeading>Your choices and rights</LegalHeading>
      <p>
        You can change your name and password, and delete your account with everything in it, on the
        Settings page. You can ask to see the information we hold about you, to correct it, or to
        delete your account, by writing to {mail}. If you&apos;re not satisfied with our answer, you
        can complain to the Office of the Privacy Commissioner of Canada.
      </p>

      <LegalHeading>Changes</LegalHeading>
      <p>
        If we change this policy, we&apos;ll update the date above. For significant changes,
        we&apos;ll tell you in Celadon or by email.
      </p>
    </LegalPage>
  );
}
