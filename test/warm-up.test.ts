import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_PAGES, fileFilters, PAGES_BY_FILE, pagesToWarm } from "../e2e/warm-up-pages";

describe("e2e warm-up pages", () => {
  it("knows every test file", () => {
    const files = readdirSync("e2e")
      .filter((f) => f.endsWith(".spec.ts"))
      .map((f) => f.replace(".spec.ts", ""));
    expect(Object.keys(PAGES_BY_FILE).sort()).toEqual(files.sort());
  });

  it("reads the file filters, skipping options and their values", () => {
    expect(fileFilters(["node", "cli.js", "test"])).toEqual([]);
    expect(
      fileFilters(["node", "cli.js", "test", "--project", "phone", "e2e\\medals.spec.ts", "-x"]),
    ).toEqual(["e2e/medals.spec.ts"]);
    expect(fileFilters(["node", "cli.js", "test", "-g", "notes", "trade", "unown"])).toEqual([
      "trade",
      "unown",
    ]);
  });

  it("warms every page for a full run or an unknown filter", () => {
    expect(pagesToWarm([])).toEqual(ALL_PAGES);
    expect(pagesToWarm(["no-such-file"])).toEqual(ALL_PAGES);
  });

  it("warms only the pages of the files being run", () => {
    expect(pagesToWarm(["e2e/medals.spec.ts"])).toEqual(["/medals"]);
    expect(pagesToWarm(["battle", "e2e/outbox.spec"])).toEqual([
      "/battle",
      "/battle/fire",
      "/outbox",
    ]);
    // A filter matches every file it's part of, as in Playwright: "outbox" runs outbox-bulk too.
    expect(pagesToWarm(["outbox"])).toEqual(["/outbox", "/outbox/bulk"]);
    expect(pagesToWarm(["accounts"])).toEqual([]);
  });
});
