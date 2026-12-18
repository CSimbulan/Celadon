// Help for the pages under the account menu: Tags, Settings and Send Feedback.

import { HelpList, HelpSection, Ui, type HelpTopic } from "./parts";

export const tagsHelp: HelpTopic = {
  title: "Tags",
  body: (
    <>
      <p>
        Your own labels for notes, such as Raid or Trade. A note can carry several, and Home groups
        open notes by tag. Open this page from the account menu, or with <Ui>Edit Tags</Ui> in a
        note&apos;s tag list. Tags are saved to your account.
      </p>

      <HelpSection title="Adding">
        <p>
          <Ui>New Tag</Ui> adds one. You can have up to 50; the count above the list shows how many
          you have.
        </p>
      </HelpSection>

      <HelpSection title="Name">
        <p>Up to 30 characters. Two tags can&apos;t share a name, even with different capitals.</p>
      </HelpSection>

      <HelpSection title="Color">
        <HelpList>
          <li>
            <Ui>Hue</Ui> picks the color (0 to 360), <Ui>Shade</Ui> how strong it is, and{" "}
            <Ui>Lightness</Ui> how light or dark.
          </li>
          <li>
            Or type or paste a <Ui>Hex</Ui> code (six digits, like #2e7d32).
          </li>
          <li>
            The preview shows the tag as it will look. Its text turns white or black by itself, so
            it&apos;s always readable.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Deleting">
        <p>
          <Ui>Delete</Ui> asks first, then takes the tag off every note that has it. The notes
          themselves stay. The tags you start with (Trade, Power Up, Medal and the rest) don&apos;t
          come back once deleted.
        </p>
      </HelpSection>
    </>
  ),
};

export const settingsHelp: HelpTopic = {
  title: "Settings",
  body: (
    <>
      <p>Your name, how Celadon looks on this device, and how you sign in.</p>

      <HelpSection title="Profile">
        <p>
          Your email, and &ldquo;not confirmed yet&rdquo; until you&apos;ve used the link we sent.
          Change your <Ui>Name</Ui> (up to 100 characters) and press <Ui>Save Name</Ui>.
        </p>
      </HelpSection>

      <HelpSection title="Theme">
        <p>
          Nine themes. Celadon is the default; <Ui>System</Ui> follows your device, using Celadon in
          light mode and Forest in dark mode. The theme is saved on this device only, so each device
          can have its own.
        </p>
      </HelpSection>

      <HelpSection title="Sign-In Methods">
        <p>
          Whether you sign in with Google, with your email and password, or both. Google signs in to
          this account when its email matches yours.
        </p>
      </HelpSection>

      <HelpSection title="Password">
        <p>
          <Ui>Change Password</Ui>, or <Ui>Set Password</Ui> if you don&apos;t have one yet.
        </p>
        <HelpList>
          <li>8 to 128 characters.</li>
          <li>Changing it signs you out on your other devices.</li>
          <li>If you only use Google, you can set a password too, once your email is confirmed.</li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Your Data">
        <p>
          The email to write to if you want to know what&apos;s stored about you. The Privacy Policy
          says what&apos;s stored.
        </p>
      </HelpSection>

      <HelpSection title="Delete Account">
        <p>
          Deletes your Celadon account and everything in it, then signs you out. It asks you to type
          your email first, and it can&apos;t be undone.
        </p>
      </HelpSection>
    </>
  ),
};

export const feedbackHelp: HelpTopic = {
  title: "Send Feedback",
  body: (
    <>
      <p>
        Tell the owner about a bug, an idea or anything else. It&apos;s sent by email, and you can
        send up to 5 an hour. You need to confirm your email first: until then the page asks you to,
        and <Ui>Resend Link</Ui> emails the confirmation link again.
      </p>

      <HelpSection title="Fields">
        <HelpList>
          <li>
            <Ui>Type</Ui>: Bug Report, Idea or Other.
          </li>
          <li>
            <Ui>Area</Ui>: the part of Celadon it&apos;s about. It starts on the page you came from.
          </li>
          <li>
            <Ui>Subject</Ui>: a short summary, up to 120 characters.
          </li>
          <li>
            <Ui>Message</Ui>: the details, up to 5,000 characters; the counter shows how many are
            left.
          </li>
          <li>
            <Ui>Steps to Reproduce</Ui> (bug reports only, optional): what you did before it went
            wrong, up to 3,000 characters.
          </li>
          <li>
            <Ui>You can reply to me at</Ui> your email: on to begin with; untick it if you
            don&apos;t want an answer.
          </li>
        </HelpList>
      </HelpSection>

      <HelpSection title="Sent Along">
        <p>
          To help track down bugs, your browser and device, screen size, theme, the page you came
          from and the app version are added, with your name, email and the time.
        </p>
      </HelpSection>
    </>
  ),
};

export const deleteUserHelp: HelpTopic = {
  title: "Delete Your Account",
  body: (
    <>
      <p>
        Deletes your Celadon account: your Pokémon GO accounts with their notes and tracker data,
        your tags, groups, Wishlist columns and your own medals. You&apos;re signed out afterwards,
        and nothing can be brought back.
      </p>
      <HelpList>
        <li>
          Type your email in <Ui>Your Email</Ui> exactly as shown; <Ui>Delete</Ui> works once it
          matches.
        </li>
        <li>
          To keep a copy, use <Ui>Export Accounts</Ui> on the Accounts page first. You can import
          that file into a new account later.
        </li>
        <li>
          Signing in again with Google or the same email afterwards starts a new, empty account.
        </li>
      </HelpList>
    </>
  ),
};
