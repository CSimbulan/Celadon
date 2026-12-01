import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_THEME, parseTheme, THEME_SCRIPT, THEME_STORAGE_KEY } from "./theme";

describe("theme", () => {
  it("defaults to light", () => {
    expect(DEFAULT_THEME).toBe("light");
    expect(parseTheme(null)).toBe("light");
    expect(parseTheme("purple")).toBe("light");
  });

  it("keeps a saved theme", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBe("system");
  });

  describe("inline script", () => {
    const original = globalThis.localStorage;
    afterEach(() => {
      Object.assign(globalThis, { localStorage: original });
    });

    function run(saved: string | null, throws = false): string | null {
      const attrs: Record<string, string> = { "data-theme": "light" };
      const document = {
        documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
      };
      const localStorage = {
        getItem: (key: string) => {
          if (throws) throw new Error("blocked");
          return key === THEME_STORAGE_KEY ? saved : null;
        },
      };
      new Function("document", "localStorage", THEME_SCRIPT)(document, localStorage);
      return attrs["data-theme"]!;
    }

    it("applies a saved theme", () => {
      expect(run("dark")).toBe("dark");
      expect(run("system")).toBe("system");
    });

    it("leaves the light default for anything else, or when storage is blocked", () => {
      expect(run(null)).toBe("light");
      expect(run("<script>")).toBe("light");
      expect(run("dark", true)).toBe("light");
    });
  });
});
