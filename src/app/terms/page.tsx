import type { Metadata } from "next";
import Link from "next/link";
import { LegalHeading, LegalPage } from "@/client/components/LegalPage";
import { contactEmail } from "@/server/env";

export const metadata: Metadata = { title: "Terms of Use" };

// Read CONTACT_EMAIL when the page is requested, so setting it doesn't need a rebuild.
export const dynamic = "force-dynamic";

/** Bump when the text changes in substance (shown under the title). */
const UPDATED = "December 5, 2026";

export default function TermsPage() {
  const email = contactEmail();
  return (
    <LegalPage title="Terms of Use" updated={UPDATED}>
      <p>
        These terms apply when you use Celadon. By creating an account or using the service, you
        agree to them. If you don&apos;t agree, please don&apos;t use Celadon.
      </p>

      <LegalHeading>The service</LegalHeading>
      <p>
        Celadon is a free tool for keeping track of your own Pokémon GO accounts. It&apos;s an
        unofficial fan project and isn&apos;t affiliated with, endorsed by or connected to Niantic,
        Nintendo, The Pokémon Company or Game Freak. Pokémon and Pokémon GO are trademarks of their
        respective owners.
      </p>

      <LegalHeading>Your account</LegalHeading>
      <ul>
        <li>Give a real email address you control, and keep your password to yourself.</li>
        <li>You&apos;re responsible for what happens under your account.</li>
        <li>
          Never enter your Pokémon GO or other passwords in Celadon. It doesn&apos;t need them.
        </li>
      </ul>

      <LegalHeading>Acceptable use</LegalHeading>
      <p>
        Don&apos;t misuse Celadon: don&apos;t try to get into other people&apos;s accounts, disrupt
        the service, overload it with automated requests, or use it for anything unlawful. We may
        suspend or close accounts that do.
      </p>

      <LegalHeading>Your content</LegalHeading>
      <p>
        What you enter stays yours. You let us store and display it to you so the service works. How
        we handle it is described in the <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <LegalHeading>No warranty</LegalHeading>
      <p>
        Celadon is provided as is, without warranties of any kind. We do our best to keep it running
        and your data safe, but we can&apos;t promise it will always be available or free of errors,
        and Pokémon information may be incomplete or out of date. Keep your own copy of anything
        important.
      </p>

      <LegalHeading>Limitation of liability</LegalHeading>
      <p>
        To the extent the law allows, we aren&apos;t liable for indirect or consequential losses, or
        for lost data, arising from your use of Celadon.
      </p>

      <LegalHeading>Changes and ending</LegalHeading>
      <p>
        We may change these terms or the service. We&apos;ll update the date above when we do, and
        tell you about significant changes. You can stop using Celadon at any time and delete your
        account on the Settings page, or ask us to.
      </p>

      <LegalHeading>Contact</LegalHeading>
      <p>
        Questions about these terms: <a href={`mailto:${email}`}>{email}</a>. These terms are
        governed by the laws of Canada and of the province where Celadon is operated. If part of
        them can&apos;t be enforced, the rest still applies.
      </p>
    </LegalPage>
  );
}
