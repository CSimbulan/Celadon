import type { Metadata } from "next";
import { PageTitle, AppShell } from "@/client/components/AppShell";
import { ConfirmEmailToSend } from "@/client/components/AuthForms";
import { FeedbackForm } from "@/client/components/FeedbackForm";
import { feedbackHelp } from "@/client/help/profile";
import { areaForPath } from "@/lib/feedback";
import { safeReturnPath } from "@/lib/return-path";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Send Feedback" };

/**
 * /feedback: report a bug, suggest an idea or say anything else; it's emailed to the contact
 * address. The account menu links here with `?from=` the page it was opened on. Only confirmed
 * accounts can send: others are asked to confirm their email first.
 */
export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const user = await requireUser("/feedback");
  const { from } = await searchParams;
  const fromPath = safeReturnPath(from);
  return (
    <AppShell user={user} path="/feedback">
      <div className="max-w-2xl">
        <PageTitle
          title="Send Feedback"
          help={feedbackHelp}
          subtitle="Report a bug, suggest an idea or tell us anything else."
        />
        <section className="border-border bg-surface rounded-xl border p-4 sm:p-6">
          {user.verified ? (
            <FeedbackForm email={user.email} from={fromPath} defaultArea={areaForPath(fromPath)} />
          ) : (
            <ConfirmEmailToSend email={user.email} />
          )}
        </section>
      </div>
    </AppShell>
  );
}
