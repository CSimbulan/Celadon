// Send Feedback: emails a bug report, idea or other note to the contact address, with Reply-To
// set to the sender when they allow it. Framework-free (no next/*), so tests call it directly.

import { isValidObjectId } from "mongoose";
import {
  diagnosticsSchema,
  FEEDBACK_TYPE_LABELS,
  feedbackSchema,
  type DiagnosticsInput,
  type FeedbackInput,
} from "../lib/feedback";
import { connectDb } from "./db/connect";
import { UserModel, isEmailVerified, type UserDoc } from "./db/models";
import { feedbackEmailMessage, sendEmail } from "./email";
import { appVersion, contactEmail } from "./env";
import { FORM_LIMITS, hitLimit } from "./rate-limit";

export type FeedbackResult =
  | { status: "sent" }
  | { status: "invalid"; error: string }
  | { status: "throttled" }
  | { status: "failed" }
  | { status: "no-user" }
  /** Their email isn't confirmed yet: only confirmed accounts can send feedback. */
  | { status: "unconfirmed" };

/** The email's Bot Check line: where the honeypot (src/lib/honeypot.ts) was filled in, if anywhere. */
function botCheckLine(formHoneypot: boolean, user: UserDoc): string {
  const caught = [
    formHoneypot && "honeypot filled on this form",
    user.signUpHoneypot && "honeypot filled at Create Account",
  ].filter(Boolean);
  if (!caught.length) return "Passed";
  const text = caught.join("; ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Email the feedback to the contact address. Only confirmed accounts can send (bots signed up
 * with addresses they can't open). `honeypot`: the form's hidden field was filled in; reported in
 * the email, not refused.
 */
export async function sendFeedback(
  userId: string,
  input: FeedbackInput,
  diagnosticsInput: DiagnosticsInput,
  { honeypot = false }: { honeypot?: boolean } = {},
): Promise<FeedbackResult> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "invalid", error: parsed.error.issues[0]?.message ?? "Check the form" };
  }
  const feedback = parsed.data;
  const diagnostics = diagnosticsSchema.parse(diagnosticsInput);

  if (!isValidObjectId(userId)) return { status: "no-user" };
  await connectDb();
  const user = await UserModel.findById(userId).lean<UserDoc>();
  if (!user) return { status: "no-user" };
  if (!isEmailVerified(user)) return { status: "unconfirmed" };
  if (honeypot) console.warn("[bot-check] Send Feedback's honeypot was filled in");

  const { max, windowMs } = FORM_LIMITS.feedback;
  if (await hitLimit(`feedback:${userId}`, max, windowMs)) return { status: "throttled" };

  const message = feedbackEmailMessage({
    to: contactEmail(),
    type: FEEDBACK_TYPE_LABELS[feedback.type],
    area: feedback.area,
    subject: feedback.subject,
    message: feedback.message,
    steps: feedback.steps,
    sender: {
      id: userId,
      name: user.name,
      email: user.email,
      verified: isEmailVerified(user),
    },
    replyTo: feedback.allowReply ? user.email : null,
    details: [
      ["Page", diagnostics.from],
      ["Browser", diagnostics.userAgent],
      ["Window", diagnostics.viewport],
      ["Theme", diagnostics.theme],
      ["App Version", appVersion()],
      ["Bot Check", botCheckLine(honeypot, user)],
      ["Sent", new Date().toISOString()],
    ],
  });
  try {
    await sendEmail(message);
    return { status: "sent" };
  } catch (err) {
    console.error("[email] Couldn't send feedback:", err);
    return { status: "failed" };
  }
}
