import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  accountsHelp,
  addAccountHelp,
  bulkAccountsHelp,
  deleteBulkAccountsHelp,
  importAccountsHelp,
  manageGroupsHelp,
  newGroupHelp,
} from "./accounts";
import {
  battlePartiesHelp,
  battleTypeHelp,
  costumeHelp,
  editPartyHelp,
  pokemonDetailsHelp,
  pokemonNotesHelp,
} from "./battle";
import { gymHelp, gymsHelp } from "./gyms";
import { customizeHomeHelp, homeHelp, workingOnBoardHelp } from "./home";
import { luckyChartHelp, luckyPairsHelp } from "./lucky";
import { checkOffMedalHelp, medalHelp, medalProgressHelp, medalsHelp } from "./medals";
import { notesHelp } from "./notes";
import { outboxHelp, outboxPokemonHelp } from "./outbox";
import type { HelpTopic } from "./parts";
import { deleteUserHelp, feedbackHelp, settingsHelp, tagsHelp } from "./profile";
import { checkOffBossHelp, risingStarHelp, toolsHelp } from "./tools";
import { unownHelp, unownLetterHelp } from "./unown";
import { wishlistColumnsHelp, wishlistHelp } from "./wishlist";

/** Every help the app shows, in each of its variants. */
const TOPICS: HelpTopic[] = [
  homeHelp,
  customizeHomeHelp,
  workingOnBoardHelp,
  accountsHelp,
  addAccountHelp,
  bulkAccountsHelp,
  deleteBulkAccountsHelp,
  importAccountsHelp,
  newGroupHelp,
  manageGroupsHelp,
  notesHelp,
  luckyChartHelp,
  luckyPairsHelp,
  battlePartiesHelp,
  battleTypeHelp("Fire"),
  battleTypeHelp("Generic"),
  editPartyHelp,
  pokemonNotesHelp,
  pokemonDetailsHelp(true),
  costumeHelp,
  pokemonDetailsHelp(false),
  outboxHelp(false),
  outboxHelp(true),
  outboxPokemonHelp(false),
  outboxPokemonHelp(true),
  wishlistHelp,
  wishlistColumnsHelp,
  unownHelp,
  unownLetterHelp,
  medalsHelp,
  medalHelp(false),
  medalHelp(true),
  medalProgressHelp,
  checkOffMedalHelp,
  gymsHelp,
  gymHelp(false),
  gymHelp(true),
  toolsHelp,
  risingStarHelp,
  checkOffBossHelp,
  tagsHelp,
  settingsHelp,
  deleteUserHelp,
  feedbackHelp,
];

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

describe("help topics", () => {
  it("have unique titles", () => {
    const titles = TOPICS.map((t) => t.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it.each(TOPICS.map((t) => [t.title, t] as const))("%s renders", (_title, topic) => {
    expect(topic.title.trim()).not.toBe("");
    expect(topic.title).not.toMatch(/…|\.\.\.$/);
    const html = renderToStaticMarkup(topic.body);
    // An intro, and something to read past it.
    expect(text(html).length).toBeGreaterThan(80);
    // Section headings are Title Case labels, never trailing off.
    for (const [, heading] of html.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)) {
      expect(heading).not.toMatch(/…|\.\.\.$/);
      expect(heading[0]).toBe(heading[0].toUpperCase());
    }
    // A line break next to a tag in JSX drops the space: "<Ui>Save</Ui>⏎saves" reads "Savesaves".
    expect(html).not.toMatch(/[\p{L}\d]<(strong|svg)/u);
    expect(html).not.toMatch(/<\/(strong|svg)>[\p{L}\d(]/u);
    // No stray JSX that rendered as text.
    expect(html).not.toMatch(/\[object Object\]|undefined/);
  });
});
