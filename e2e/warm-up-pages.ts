// Which pages the warm-up (global-setup.ts) opens. A full run needs them all; a run of one or two
// test files only needs theirs, which cuts most of the wait for a single-file re-run.
// The dev sign-in (and with it /signin and /accounts) is always warmed: nearly every test uses it.

/** Pages each test file opens, beyond the sign-in and Accounts. Add new test files here. */
export const PAGES_BY_FILE: Record<string, string[]> = {
  accounts: [],
  bulk: ["/lucky"],
  "check-off": ["/medals", "/tools/risingstar"],
  auth: [
    "/",
    "/home",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/settings",
  ],
  battle: ["/battle", "/battle/fire"],
  feedback: ["/lucky", "/feedback"],
  groups: ["/battle/fire"],
  gyms: ["/gyms"],
  home: ["/", "/privacy"],
  help: [
    "/home",
    "/lucky",
    "/lucky/000000000000000000000000",
    "/battle",
    "/battle/fire",
    "/outbox",
    "/outbox/bulk",
    "/wishlist",
    "/unown",
    "/medals",
    "/gyms",
    "/tools",
    "/tools/risingstar",
    "/tags",
    "/settings",
    "/feedback",
  ],
  "home-tab": [
    "/home",
    "/home/000000000000000000000000",
    "/accounts/000000000000000000000000",
    "/unown/000000000000000000000000",
  ],
  lucky: ["/lucky"],
  "main-account": ["/outbox"],
  medals: ["/medals"],
  notes: ["/tags", "/gyms"],
  outbox: ["/outbox"],
  "outbox-bulk": ["/outbox", "/outbox/bulk"],
  "page-data": ["/home", "/gyms"],
  pokemon: ["/dev/pokemon"],
  "side-nav": ["/outbox", "/outbox/000000000000000000000000", "/lucky/000000000000000000000000"],
  theme: ["/settings"],
  tools: ["/tools", "/tools/risingstar", "/tools/risingstar/000000000000000000000000"],
  transfer: [],
  unown: ["/unown"],
  wishlist: ["/wishlist", "/wishlist/pages/000000000000000000000000"],
};

/** Every page, for a full run (signed-out pages first). */
export const ALL_PAGES = [
  ...new Set([
    "/",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/privacy",
    ...Object.values(PAGES_BY_FILE).flat(),
  ]),
];

/** Playwright options that take a value, so the value isn't read as a test file filter. */
const OPTIONS_WITH_VALUES = new Set([
  "--project",
  "--grep",
  "-g",
  "--grep-invert",
  "--workers",
  "-j",
  "--reporter",
  "--repeat-each",
  "--retries",
  "--timeout",
  "--config",
  "-c",
  "--output",
  "--shard",
  "--max-failures",
  "--trace",
  "--global-timeout",
  "--update-snapshots",
]);

/** The file filters given after `playwright test` ("e2e/medals.spec.ts", "medals"). */
export function fileFilters(argv: readonly string[]): string[] {
  const start = argv.indexOf("test");
  if (start === -1) return [];
  const filters: string[] = [];
  for (let i = start + 1; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith("-")) {
      if (OPTIONS_WITH_VALUES.has(arg)) i++;
      continue;
    }
    filters.push(arg.replace(/\\/g, "/"));
  }
  return filters;
}

/**
 * The pages to warm up for a run with these file filters: every page when there are none, or
 * when a filter matches no known test file (better slow than flaky); otherwise just theirs.
 */
export function pagesToWarm(filters: readonly string[]): string[] {
  if (filters.length === 0) return ALL_PAGES;
  const pages = new Set<string>();
  for (const filter of filters) {
    // Playwright matches a filter against the test file's path, as a regular expression.
    const files = Object.keys(PAGES_BY_FILE).filter((name) => {
      const path = `e2e/${name}.spec.ts`;
      try {
        return new RegExp(filter).test(path);
      } catch {
        return path.includes(filter);
      }
    });
    if (files.length === 0) return ALL_PAGES;
    for (const name of files) for (const page of PAGES_BY_FILE[name]!) pages.add(page);
  }
  return ALL_PAGES.filter((p) => pages.has(p));
}
