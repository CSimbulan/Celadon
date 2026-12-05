// Sends email through Brevo's transactional API (https://developers.brevo.com). With no
// BREVO_API_KEY (local development, dev:memory, tests), emails aren't sent: they're printed to
// the server log and kept in memory, where tests and the dev-only /api/dev/last-email read them.
// In production a missing key is an error instead (see missingProductionEnv).
// Framework-free, like the rest of src/server.

import { BRAND } from "../brand";

export type Email = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Where replies go instead of the sender (feedback: the person who sent it). */
  replyTo?: string;
  /**
   * Which sender it comes from: "account" emails (confirmations, password links) use EMAIL_FROM;
   * "feedback" uses FEEDBACK_EMAIL_FROM, falling back to EMAIL_FROM.
   */
  sender?: "account" | "feedback";
};

/**
 * Emails "sent" without an API key, newest last (at most 20). Kept on globalThis: page code and
 * API routes each load their own copy of this module, and both need the same outbox.
 */
export const outbox: Email[] = ((globalThis as { __celadonOutbox?: Email[] }).__celadonOutbox ??=
  []);

/** "Celadon <hello@example.com>" or a bare address → Brevo's sender object. */
function parseSender(from: string): { name?: string; email: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return match ? { name: match[1] || undefined, email: match[2] } : { email: from.trim() };
}

/** The From address for an email (see Email.sender), or undefined if none is set. */
export function senderFor(email: Pick<Email, "sender">): string | undefined {
  const feedback = email.sender === "feedback" ? process.env.FEEDBACK_EMAIL_FROM?.trim() : "";
  return feedback || process.env.EMAIL_FROM?.trim() || undefined;
}

export async function sendEmail(email: Email): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "production") {
    // Never print the message in production: its links sign people in or reset passwords.
    throw new Error("BREVO_API_KEY isn't set, so email can't be sent");
  }
  if (!apiKey) {
    outbox.push(email);
    if (outbox.length > 20) outbox.shift();
    if (process.env.NODE_ENV !== "test") {
      const replyTo = email.replyTo ? `\n[email] Reply-To: ${email.replyTo}` : "";
      console.info(
        `\n[email] To: ${email.to}${replyTo}\n[email] ${email.subject}\n${email.text}\n`,
      );
    }
    return;
  }
  const from = senderFor(email);
  if (!from) throw new Error("EMAIL_FROM must be set to send email");
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: parseSender(from),
      to: [{ email: email.to }],
      subject: email.subject,
      textContent: email.text,
      htmlContent: email.html,
      ...(email.replyTo ? { replyTo: { email: email.replyTo } } : {}),
    }),
  });
  if (!res.ok) {
    throw new Error(`Brevo couldn't send the email (${res.status}): ${await res.text()}`);
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const MUTED = "font-size:13px;line-height:1.5;color:#2c3d36";

/**
 * The Celadon mark (src/app/icon.svg) at 48px, drawn with tables and rounded borders: most email
 * apps (Gmail included) won't show SVG, and an image would need a public address. Outlook for
 * Windows ignores rounded corners, so there the ring and dot are square.
 */
const LOGO_COLORS = { tile: "#2c6e5a", ring: "#ace1af", dot: "#d4af37" };
const cell = (style: string, content = "") =>
  `<td style="padding:0;font-size:0;line-height:0;${style}">${content}</td>`;
const bar = `<div style="height:4px;background:${LOGO_COLORS.ring};font-size:0;line-height:0">&nbsp;</div>`;
const LOGO = `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto 10px;border-collapse:collapse"><tr><td align="center" valign="middle" style="width:48px;height:48px;padding:0;background:${LOGO_COLORS.tile};border-radius:12px">
<div style="width:24px;height:24px;margin:0 auto;border:4px solid ${LOGO_COLORS.ring};border-radius:50%">
<table role="presentation" cellpadding="0" cellspacing="0" style="width:24px;height:24px;border-collapse:collapse">
<tr>${cell("height:5px", "")}${cell("height:5px")}${cell("height:5px")}</tr>
<tr>${cell("width:5px;vertical-align:middle", bar)}${cell("width:14px;height:14px", `<div style="width:8px;height:8px;border:3px solid ${LOGO_COLORS.ring};border-radius:50%;background:${LOGO_COLORS.dot}"></div>`)}${cell("width:5px;vertical-align:middle", bar)}</tr>
<tr>${cell("height:5px")}${cell("height:5px")}${cell("height:5px")}</tr>
</table>
</div>
</td></tr></table>`;

/**
 * An email laid out like the sign-in page: a card with a brand strip and "Celadon" on top, then
 * `body` (HTML, already escaped). Tables and inline styles, as email clients expect.
 */
function card(body: string, maxWidth = 480): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#ace1af">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ace1af">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${maxWidth}px;background:#8cb88e;border-radius:8px;overflow:hidden;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#13201c">
<tr><td style="height:6px;line-height:6px;font-size:0;background:${BRAND.primary}">&nbsp;</td></tr>
<tr><td align="center" style="padding:28px 32px 8px">
${LOGO}
<div style="font-size:24px;font-weight:700;color:${BRAND.primaryText}">Celadon</div>
</td></tr>
<tr><td style="padding:16px 32px 28px;font-size:15px;line-height:1.5">
${body}
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

/** A short email with one button-style link. */
function linkEmail(
  to: string,
  subject: string,
  intro: string,
  action: string,
  url: string,
  outro: string,
): Email {
  return {
    to,
    subject,
    text: `Celadon\n\n${intro}\n\n${action}: ${url}\n\n${outro}`,
    html: card(`<p style="margin:0 0 20px">${escapeHtml(intro)}</p>
<p style="margin:0 0 20px;text-align:center"><a href="${escapeHtml(url)}" style="display:inline-block;padding:11px 22px;background:${BRAND.primary};color:${BRAND.onPrimary};border-radius:6px;text-decoration:none;font-weight:600">${escapeHtml(action)}</a></p>
<p style="margin:0 0 12px;${MUTED}">Or paste this link into your browser:<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>
<p style="margin:0;${MUTED}">${escapeHtml(outro)}</p>`),
  };
}

export const verifyEmailMessage = (to: string, url: string) =>
  linkEmail(
    to,
    "Confirm your email for Celadon",
    "Thanks for signing up for Celadon. Confirm this is your email address:",
    "Confirm Email",
    url,
    "The link works for 24 hours. If you didn't sign up, you can ignore this email.",
  );

export const passwordEmailMessage = (to: string, url: string) =>
  linkEmail(
    to,
    "Reset your Celadon password",
    "Someone asked to reset the password for the Celadon account that uses this email. Choose a new password here:",
    "Reset Password",
    url,
    "The link works for 1 hour. If you didn't ask for this, you can ignore this email; your account hasn't changed.",
  );

/** What a feedback email says: the form's fields, who sent it, and the technical details. */
export type FeedbackEmail = {
  to: string;
  type: string;
  area: string | null;
  subject: string;
  message: string;
  steps: string | null;
  sender: { id: string; name: string | null; email: string; verified: boolean };
  replyTo: string | null;
  details: [label: string, value: string | null][];
};

/** The email the Send Feedback form sends to the contact address. */
export function feedbackEmailMessage(f: FeedbackEmail): Email {
  const senderEmail = `${f.sender.email}${f.sender.verified ? "" : " (not confirmed)"}`;
  const from = `${f.sender.name ? `${f.sender.name} <${senderEmail}>` : senderEmail}`;
  const facts: [string, string][] = [
    ["Type", f.type],
    ["Area", f.area ?? "Not given"],
    ["From", from],
    ["User ID", f.sender.id],
    ["Reply", f.replyTo ? "Replies go to the sender" : "The sender didn't ask for a reply"],
  ];
  const details = f.details.map(([label, value]): [string, string] => [label, value ?? "Unknown"]);
  const rows = (list: [string, string][]) =>
    list
      .map(
        ([label, value]) =>
          `<tr><td style="padding:2px 12px 2px 0;vertical-align:top;font-weight:600;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:2px 0;word-break:break-word">${escapeHtml(value)}</td></tr>`,
      )
      .join("\n");
  const block = (title: string, text: string) =>
    `<h2 style="margin:20px 0 6px;font-size:15px">${escapeHtml(title)}</h2>
<div style="white-space:pre-wrap;word-break:break-word;background:#ffffff;border-radius:6px;padding:10px 12px">${escapeHtml(text)}</div>`;
  const lines = (list: [string, string][]) => list.map(([l, v]) => `${l}: ${v}`).join("\n");

  return {
    to: f.to,
    sender: "feedback",
    replyTo: f.replyTo ?? undefined,
    subject: `[Celadon ${f.type === "Other" ? "Feedback" : f.type}] ${f.subject}`,
    text: [
      `Celadon feedback: ${f.subject}`,
      lines(facts),
      `Message:\n${f.message}`,
      ...(f.steps ? [`Steps to Reproduce:\n${f.steps}`] : []),
      `Technical details:\n${lines(details)}`,
    ].join("\n\n"),
    html: card(
      `<h1 style="margin:0 0 12px;font-size:18px;word-break:break-word">${escapeHtml(f.subject)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px">
${rows(facts)}
</table>
${block("Message", f.message)}
${f.steps ? block("Steps to Reproduce", f.steps) : ""}
<h2 style="margin:20px 0 6px;font-size:15px">Technical Details</h2>
<table role="presentation" cellpadding="0" cellspacing="0" style="${MUTED}">
${rows(details)}
</table>`,
      640,
    ),
  };
}
