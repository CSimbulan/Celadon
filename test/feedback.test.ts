import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  areaForPath,
  diagnosticsSchema,
  FEEDBACK_SUBJECT_MAX,
  feedbackSchema,
  type FeedbackInput,
} from "../src/lib/feedback";
import { connectDb } from "../src/server/db/connect";
import { UserModel } from "../src/server/db/models";
import { outbox, sendEmail } from "../src/server/email";
import { appVersion, contactEmail } from "../src/server/env";
import { sendFeedback } from "../src/server/feedback";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("celadon-feedback-test");
  await connectDb(process.env.MONGODB_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await mongoose.connection.db!.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  outbox.length = 0;
});

const BUG: FeedbackInput = {
  type: "BUG",
  area: "Lucky Chart",
  subject: "Pairs <b>vanish</b>",
  message: "I ticked a pair & it was gone after a reload.",
  steps: "1. Open the Lucky Chart\n2. Tick a pair",
  allowReply: true,
};

const DIAGNOSTICS = {
  userAgent: "Mozilla/5.0 (Test)",
  viewport: "390×844",
  theme: "dark",
  from: "/lucky",
};

async function makeUser(fields: Record<string, unknown> = {}) {
  const user = await UserModel.create({
    email: "ash@example.com",
    name: "Ash",
    emailVerifiedAt: new Date(),
    ...fields,
  });
  return user._id.toString();
}

describe("feedback schema", () => {
  it("trims, keeps steps for bug reports only and treats an empty area as not given", () => {
    const bug = feedbackSchema.parse({ ...BUG, subject: "  Hi  ", area: "" });
    expect(bug).toMatchObject({ subject: "Hi", area: null, steps: BUG.steps });
    const idea = feedbackSchema.parse({ ...BUG, type: "IDEA" });
    expect(idea.steps).toBeNull();
    expect(feedbackSchema.parse({ ...BUG, steps: "   " }).steps).toBeNull();
    // Browsers send line breaks as CR LF.
    const crlf = feedbackSchema.parse({ ...BUG, message: "a\r\nb", steps: "1\r\n2" });
    expect(crlf).toMatchObject({ message: "a\nb", steps: "1\n2" });
  });

  it("refuses missing or oversized fields and unknown choices", () => {
    expect(feedbackSchema.safeParse({ ...BUG, subject: " " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...BUG, message: "" }).success).toBe(false);
    const long = "x".repeat(FEEDBACK_SUBJECT_MAX + 1);
    expect(feedbackSchema.safeParse({ ...BUG, subject: long }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...BUG, type: "SPAM" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...BUG, area: "Somewhere" }).success).toBe(false);
  });

  it("cuts technical details to size instead of refusing them", () => {
    const parsed = diagnosticsSchema.parse({ userAgent: "a".repeat(900), theme: "" });
    expect(parsed.userAgent).toHaveLength(500);
    expect(parsed.theme).toBeNull();
    expect(parsed.from).toBeNull();
  });

  it("finds the area for a page", () => {
    expect(areaForPath("/home")).toBe("Home");
    expect(areaForPath("/home/abc")).toBe("Home");
    expect(areaForPath("/lucky")).toBe("Lucky Chart");
    expect(areaForPath("/lucky/abc?x=1")).toBe("Lucky Chart");
    expect(areaForPath("/outbox/bulk")).toBe("Outbox");
    expect(areaForPath("/tags")).toBe("Notes & Tags");
    expect(areaForPath("/settings")).toBe("Account & Sign-In");
    expect(areaForPath("/luckyx")).toBe("");
    expect(areaForPath(null)).toBe("");
  });
});

describe("sendFeedback", () => {
  it("emails the contact address with Reply-To, the fields and the details, escaped", async () => {
    const id = await makeUser();
    expect(await sendFeedback(id, BUG, DIAGNOSTICS)).toEqual({ status: "sent" });
    expect(outbox).toHaveLength(1);
    const email = outbox[0]!;
    expect(email.to).toBe(contactEmail());
    expect(email.replyTo).toBe("ash@example.com");
    expect(email.subject).toBe("[Celadon Bug Report] Pairs <b>vanish</b>");
    for (const text of [
      "Area: Lucky Chart",
      "From: Ash <ash@example.com>",
      `User ID: ${id}`,
      BUG.message,
      `Steps to Reproduce:\n${BUG.steps}`,
      "Browser: Mozilla/5.0 (Test)",
      "Window: 390×844",
      "Theme: dark",
      "Page: /lucky",
      `App Version: ${appVersion()}`,
      "Bot Check: Passed",
    ]) {
      expect(email.text).toContain(text);
    }
    expect(email.html).not.toContain("<b>vanish</b>");
    expect(email.html).toContain("&#60;b&#62;vanish");
    expect(email.html).toContain("it was gone");
  });

  it("leaves out Reply-To when the sender doesn't want a reply", async () => {
    const id = await makeUser();
    await sendFeedback(id, { ...BUG, type: "OTHER", allowReply: false, area: "" }, {});
    const email = outbox[0]!;
    expect(email.replyTo).toBeUndefined();
    expect(email.subject).toBe("[Celadon Feedback] Pairs <b>vanish</b>");
    expect(email.text).toContain("Area: Not given");
    expect(email.text).toContain("Browser: Unknown");
    expect(email.text).not.toContain("Steps to Reproduce");
  });

  it("refuses invalid input and unknown users without sending", async () => {
    const id = await makeUser();
    expect(await sendFeedback(id, { ...BUG, subject: "" }, {})).toEqual({
      status: "invalid",
      error: "Add a subject",
    });
    expect(await sendFeedback(new mongoose.Types.ObjectId().toString(), BUG, {})).toEqual({
      status: "no-user",
    });
    expect(await sendFeedback("not-an-id", BUG, {})).toEqual({ status: "no-user" });
    expect(outbox).toHaveLength(0);
  });

  it("refuses an unconfirmed email without sending or counting it", async () => {
    const id = await makeUser({ emailVerifiedAt: null });
    expect(await sendFeedback(id, BUG, {})).toEqual({ status: "unconfirmed" });
    expect(outbox).toHaveLength(0);
    // Once confirmed, the hour's 5 are all still there.
    await UserModel.updateOne({ _id: id }, { emailVerifiedAt: new Date() });
    for (let i = 0; i < 5; i++) expect((await sendFeedback(id, BUG, {})).status).toBe("sent");
  });

  it("reports a filled-in honeypot, on this form or at Create Account, but still sends", async () => {
    const id = await makeUser({ signUpHoneypot: true });
    expect(await sendFeedback(id, BUG, {}, { honeypot: true })).toEqual({ status: "sent" });
    expect(outbox[0]!.text).toContain(
      "Bot Check: Honeypot filled on this form; honeypot filled at Create Account",
    );
    await sendFeedback(id, BUG, {});
    expect(outbox[1]!.text).toContain("Bot Check: Honeypot filled at Create Account");
  });

  it("allows 5 a user an hour", async () => {
    const id = await makeUser();
    const other = await makeUser({ email: "misty@example.com" });
    const results = [];
    for (let i = 0; i < 6; i++) results.push((await sendFeedback(id, BUG, {})).status);
    expect(results).toEqual(["sent", "sent", "sent", "sent", "sent", "throttled"]);
    expect((await sendFeedback(other, BUG, {})).status).toBe("sent");
    expect(outbox).toHaveLength(6);
  });
});

describe("sending through Brevo", () => {
  const realFetch = globalThis.fetch;
  let sent: { sender: { name?: string; email: string }; replyTo?: { email: string } }[] = [];
  beforeEach(() => {
    sent = [];
    process.env.BREVO_API_KEY = "test-key";
    process.env.EMAIL_FROM = "Celadon <no-reply@celadon.example>";
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(init.body as string));
      return new Response("{}", { status: 201 });
    }) as typeof fetch;
  });
  afterAll(() => {
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM;
    delete process.env.FEEDBACK_EMAIL_FROM;
    globalThis.fetch = realFetch;
  });

  it("sends feedback from FEEDBACK_EMAIL_FROM and account emails from EMAIL_FROM", async () => {
    process.env.FEEDBACK_EMAIL_FROM = "Celadon Feedback <feedback@celadon.example>";
    const id = await makeUser();
    await sendFeedback(id, BUG, {});
    await sendEmail({ to: "ash@example.com", subject: "Confirm", text: "t", html: "h" });
    expect(sent[0]).toMatchObject({
      sender: { name: "Celadon Feedback", email: "feedback@celadon.example" },
      replyTo: { email: "ash@example.com" },
    });
    expect(sent[1]!.sender).toEqual({ name: "Celadon", email: "no-reply@celadon.example" });
    expect(sent[1]!.replyTo).toBeUndefined();
  });

  it("falls back to EMAIL_FROM for feedback when FEEDBACK_EMAIL_FROM is empty", async () => {
    process.env.FEEDBACK_EMAIL_FROM = "";
    const id = await makeUser();
    await sendFeedback(id, BUG, {});
    expect(sent[0]!.sender.email).toBe("no-reply@celadon.example");
  });
});
