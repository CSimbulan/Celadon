"use server";

import type { FeedbackType } from "@/lib/feedback";
import { contactEmail } from "@/server/env";
import { sendFeedback } from "@/server/feedback";
import { auth } from "@/server/auth/config";
import { HONEYPOT_FIELD, honeypotFilled } from "@/lib/honeypot";
import { field, kept, type FormState } from "./form-data";

// The Send Feedback form's server action (see src/server/feedback.ts).

const TEXT_FIELDS = ["type", "area", "subject", "message", "steps"];

export async function sendFeedbackAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { ...kept(formData, TEXT_FIELDS), allowReply: field(formData, "allowReply") };
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in first.", values };
  const result = await sendFeedback(
    session.user.id,
    {
      // Checked by the schema, like the rest.
      type: field(formData, "type") as FeedbackType,
      area: field(formData, "area"),
      subject: field(formData, "subject"),
      message: field(formData, "message"),
      steps: field(formData, "steps"),
      allowReply: formData.get("allowReply") === "on",
    },
    {
      userAgent: field(formData, "userAgent"),
      viewport: field(formData, "viewport"),
      theme: field(formData, "theme"),
      from: field(formData, "from"),
    },
    { honeypot: honeypotFilled(formData.get(HONEYPOT_FIELD)) },
  );
  switch (result.status) {
    case "sent":
      return { message: "Thanks! Your feedback was sent." };
    case "invalid":
      return { error: `${result.error}.`, values };
    case "throttled":
      return {
        error: "You've sent a lot of feedback in the last hour. Try again later.",
        values,
      };
    case "failed":
      return {
        error: `We couldn't send your feedback just now. Try again in a few minutes, or email ${contactEmail()}.`,
        values,
      };
    case "no-user":
      return { error: "Sign in first.", values };
    case "unconfirmed":
      return {
        error: "Confirm your email first: open the link we sent you, then send this again.",
        values,
      };
  }
}
