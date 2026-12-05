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
  | { status: "no-user" };

export async function sendFeedback(
  userId: string,
  input: FeedbackInput,
  diagnosticsInput: DiagnosticsInput,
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
