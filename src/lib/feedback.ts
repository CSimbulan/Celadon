// Send Feedback (/feedback): bug reports, ideas and anything else, emailed to the contact address.
// Shared by the form (limits, labels) and the server (validation).

import { z } from "zod";
import { NOTE_TAB_INFO, NOTE_TABS } from "./notes";

export const FEEDBACK_TYPES = ["BUG", "IDEA", "OTHER"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_TYPE_LABELS: Record<FeedbackType, string> = {
  BUG: "Bug Report",
  IDEA: "Idea",
  OTHER: "Other",
};

/** Where in Celadon it's about: the dashboard tabs, then the pages outside them. */
export const FEEDBACK_AREAS = [
  "Home",
  ...NOTE_TABS.map((tab) => NOTE_TAB_INFO[tab].label),
  "Tools",
  "Notes & Tags",
  "Account & Sign-In",
  "Other",
] as const;

export const FEEDBACK_SUBJECT_MAX = 120;
export const FEEDBACK_MESSAGE_MAX = 5000;
export const FEEDBACK_STEPS_MAX = 3000;

const limit = (max: number) => `Use at most ${max.toLocaleString("en")} characters`;

/** Text that may span lines: browsers send a text box's line breaks as CR LF; keep just LF. */
const lines = (text: z.ZodString) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n"))
    .pipe(text);

export const feedbackSchema = z
  .object({
    type: z.enum(FEEDBACK_TYPES, "Choose a type"),
    // An empty choice means "not said".
    area: z
      .string()
      .trim()
      .refine((area) => area === "" || (FEEDBACK_AREAS as readonly string[]).includes(area), {
        message: "Choose an area from the list",
      })
      .transform((area) => area || null),
    subject: z
      .string()
      .trim()
      .min(1, "Add a subject")
      .max(FEEDBACK_SUBJECT_MAX, limit(FEEDBACK_SUBJECT_MAX)),
    message: lines(
      z
        .string()
        .trim()
        .min(1, "Write a message")
        .max(FEEDBACK_MESSAGE_MAX, limit(FEEDBACK_MESSAGE_MAX)),
    ),
    steps: lines(z.string().trim().max(FEEDBACK_STEPS_MAX, limit(FEEDBACK_STEPS_MAX))),
    allowReply: z.boolean(),
  })
  // Steps to Reproduce only belong to bug reports.
  .transform((input) => ({ ...input, steps: input.type === "BUG" ? input.steps || null : null }));

export type FeedbackInput = z.input<typeof feedbackSchema>;
export type Feedback = z.output<typeof feedbackSchema>;

/**
 * Technical details the form adds by itself. They come from the browser, so each is cut to a
 * sensible length rather than refused: a report shouldn't fail because of them.
 */
const clipped = (max: number) =>
  z
    .string()
    .optional()
    .transform((value) => value?.trim().slice(0, max) || null);

export const diagnosticsSchema = z.object({
  userAgent: clipped(500),
  viewport: clipped(40),
  theme: clipped(20),
  from: clipped(200),
});

export type DiagnosticsInput = z.input<typeof diagnosticsSchema>;
export type Diagnostics = z.output<typeof diagnosticsSchema>;

/** Paths outside the dashboard tabs, mapped to their area. */
const OTHER_AREAS: [prefix: string, area: string][] = [
  ["/home", "Home"],
  ["/tools", "Tools"],
  ["/tags", "Notes & Tags"],
  ["/settings", "Account & Sign-In"],
  ["/signin", "Account & Sign-In"],
  ["/signup", "Account & Sign-In"],
];

/** The area for a page path (`/lucky/abc` → "Lucky Chart"), or "" when there's no match. */
export function areaForPath(path: string | null | undefined): string {
  if (!path) return "";
  const pathname = path.split(/[?#]/)[0]!;
  const matches = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  const tab = NOTE_TABS.find((t) => matches(NOTE_TAB_INFO[t].href));
  if (tab) return NOTE_TAB_INFO[tab].label;
  return OTHER_AREAS.find(([prefix]) => matches(prefix))?.[1] ?? "";
}
