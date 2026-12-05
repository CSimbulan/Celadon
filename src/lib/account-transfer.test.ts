import { describe, expect, it } from "vitest";
import { exportFileName, readAccountExport } from "./account-transfer";

describe("exportFileName", () => {
  const day = new Date(2026, 11, 4, 23, 30);

  it("uses the display name and the local date", () => {
    expect(exportFileName("Chris", "c@example.com", day)).toBe(
      "Chris_account_data_2026-12-04.json",
    );
  });

  it("falls back to the email, and makes the name file-safe", () => {
    expect(exportFileName(null, "trainer.red@example.com", day)).toBe(
      "trainer.red_account_data_2026-12-04.json",
    );
    expect(exportFileName("  ", "ash@example.com", day)).toBe("ash_account_data_2026-12-04.json");
    expect(exportFileName("Ash / Pikachu: #1", "a@b.c", day)).toBe(
      "Ash_Pikachu_1_account_data_2026-12-04.json",
    );
    expect(exportFileName("Zoë", "a@b.c", day)).toBe("Zoë_account_data_2026-12-04.json");
  });
});

describe("readAccountExport", () => {
  const file = (accounts: object[]) =>
    JSON.stringify({ format: "celadon-accounts", version: 1, accounts });

  it("fills in what a file leaves out", () => {
    const read = readAccountExport(file([{ name: "Ash" }]));
    expect(read.ok && read.file.accounts[0]).toMatchObject({
      name: "Ash",
      main: false,
      group: null,
      notes: [],
      luckyFriends: [],
    });
  });

  it("says where each problem is", () => {
    const read = readAccountExport(
      file([{ name: "Ash" }, { name: "Brock", notes: [{ tab: "GENERAL", text: "" }] }]),
    );
    expect(!read.ok && read.problems).toEqual([
      "Account 2 (Brock), notes 1, text: Write something first",
    ]);
    expect(readAccountExport('{"format":"celadon-accounts","version":2,"accounts":[]}')).toEqual({
      ok: false,
      problems: ["Celadon can't read this export's version (it reads version 1)"],
    });
  });
});
