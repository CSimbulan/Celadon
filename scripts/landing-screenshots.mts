// Takes the landing page's screenshots (src/client/landing/*.webp) from the real app: signs in with
// the dev login, fills a made-up set of accounts, and saves /battle/fire and /accounts at desktop
// size and /outbox at phone size. Everything in them is example data.
//
// Start `npm run dev:memory:pokemon` first (the sample list hasn't enough Fire Pokémon), then run
// `npm run images:landing`. Only for a server on this computer (PORT=… for another port), so it
// can never add these accounts to the live site.
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import sharp from "sharp"; // installed with Next

const BASE_URL = `http://localhost:${process.env.PORT ?? "3000"}`;
const OUT = "src/client/landing";
/** The saved pictures' widths: about twice the size they're shown at on a large screen. */
const DESKTOP_WIDTH = 2400;
const PHONE_WIDTH = 900;

type Tags = Partial<
  Record<
    "shiny" | "shadow" | "purified" | "xxs" | "xxl" | "mega" | "dynamax" | "gigantamax",
    boolean
  >
>;
type Ivs = [number, number, number];
const HUNDO: Ivs = [15, 15, 15];

/** A party Pokémon: its level, IVs, moves, tags and background. */
const fighter = (
  pokemonId: string,
  level: number,
  [ivAttack, ivDefense, ivStamina]: Ivs,
  [fastMove, chargedMove, chargedMove2]: [string, string, string],
  tags: Tags = {},
  locationCard: string | null = null,
) => ({
  pokemonId,
  level,
  ivAttack,
  ivDefense,
  ivStamina,
  fastMove,
  chargedMove,
  chargedMove2,
  ...tags,
  locationCard,
  background: !!locationCard,
});

/** An Outbox Pokémon: how many, its tags and background. */
const sent = (
  pokemonId: string,
  quantity: number,
  tags: Tags = {},
  locationCard: string | null = null,
) => ({ quantity, pokemon: { pokemonId, ...tags, locationCard, background: !!locationCard } });

const GROUPS = [
  { name: "Raid Team", color: "TEAL" },
  { name: "Trade Team", color: "AMBER" },
  { name: "Gym Team", color: "PURPLE" },
] as const;

type Example = {
  name: string;
  team: "MYSTIC" | "VALOR" | "INSTINCT";
  group: (typeof GROUPS)[number]["name"] | null;
  /** Level, then raid passes, remote passes, Max Particles, coins, Rare Candy, Rare Candy XL. */
  counts: [number, number, number, number, number, number, number];
  friendCode: string;
  referralCode: string;
  fire?: { rating: "S" | "A" | "B"; members: ReturnType<typeof fighter>[] };
};

/** With a Fire party: the only accounts on /battle/fire's screenshot. */
const FIGHTERS: Example[] = [
  {
    name: "Ash",
    team: "VALOR",
    group: "Raid Team",
    counts: [80, 12, 5, 800, 4250, 312, 86],
    friendCode: "482177301956",
    referralCode: "K7PLM2QXA",
    fire: {
      rating: "S",
      members: [
        fighter(
          "RESHIRAM",
          50,
          HUNDO,
          ["Fire Fang", "Fusion Flare", "Draco Meteor"],
          { shiny: true },
          "sb_GoTour2025_black_white",
        ),
        fighter(
          "BLAZIKEN",
          50,
          HUNDO,
          ["Fire Spin", "Blast Burn", "Overheat"],
          { mega: true, shiny: true },
          "sb_GoTour2026_ruby",
        ),
        fighter("HO_OH", 45, [15, 14, 15], ["Incinerate", "Sacred Fire", "Brave Bird"], {
          shadow: true,
        }),
        fighter(
          "VOLCARONA",
          50,
          [15, 15, 14],
          ["Fire Spin", "Overheat", "Flame Charge"],
          {},
          "lc_GoFest2025_osaka",
        ),
        fighter("CINDERACE", 40, [14, 15, 15], ["Fire Spin", "Flamethrower", "Focus Blast"], {
          gigantamax: true,
        }),
        fighter(
          "HEATRAN",
          45,
          [15, 13, 15],
          ["Fire Spin", "Magma Storm", "Earth Power"],
          { xxl: true },
          "lc_GoFest2025_paris",
        ),
      ],
    },
  },
  {
    name: "Misty",
    team: "MYSTIC",
    group: "Raid Team",
    counts: [74, 7, 3, 640, 2115, 198, 41],
    friendCode: "109355268841",
    referralCode: "R2TNW8VCE",
    fire: {
      rating: "A",
      members: [
        fighter(
          "CHANDELURE",
          45,
          HUNDO,
          ["Fire Spin", "Overheat", "Flame Charge"],
          { shiny: true },
          "lc_CherryBlossomFest2025_yeouido",
        ),
        fighter("ENTEI", 40, [15, 13, 14], ["Fire Fang", "Overheat", "Iron Head"], {
          shadow: true,
        }),
        fighter("CHARIZARD", 45, [15, 14, 15], ["Fire Spin", "Blast Burn", "Overheat"], {
          gigantamax: true,
          shiny: true,
        }),
        fighter(
          "MOLTRES",
          40,
          [13, 14, 15],
          ["Fire Spin", "Sky Attack", "Overheat"],
          { purified: true },
          "sb_Season20_TalesOfTransformation",
        ),
        fighter(
          "CERULEDGE",
          40,
          [15, 15, 13],
          ["Incinerate", "Flamethrower", "Shadow Ball"],
          {},
          "sb_WorldSpecial_Blue",
        ),
        fighter("SKELEDIRGE", 35, [12, 15, 13], ["Incinerate", "Flamethrower", "Shadow Ball"], {
          xxs: true,
        }),
      ],
    },
  },
  {
    name: "Gary",
    team: "MYSTIC",
    group: "Trade Team",
    counts: [78, 15, 8, 920, 6480, 405, 120],
    friendCode: "226084175093",
    referralCode: "B5QYF1ZKG",
    fire: {
      rating: "S",
      members: [
        fighter(
          "CHARIZARD",
          50,
          HUNDO,
          ["Fire Spin", "Blast Burn", "Overheat"],
          { mega: true, shiny: true },
          "sb_GoFest2025",
        ),
        fighter("RESHIRAM", 45, HUNDO, ["Fire Fang", "Fusion Flare", "Draco Meteor"]),
        fighter(
          "BLACEPHALON",
          50,
          [15, 15, 14],
          ["Incinerate", "Mystical Fire", "Shadow Ball"],
          {},
          "lc_nagasaki2025",
        ),
        fighter("CHANDELURE", 50, [15, 14, 15], ["Fire Spin", "Overheat", "Flame Charge"], {
          shadow: true,
        }),
        fighter("HO_OH", 40, [14, 15, 15], ["Incinerate", "Sacred Fire", "Brave Bird"], {
          purified: true,
          shiny: true,
        }),
        fighter(
          "ARMAROUGE",
          40,
          [13, 15, 14],
          ["Incinerate", "Flamethrower", "Shadow Ball"],
          { xxs: true },
          "sb_WorldSpecial_Blue",
        ),
      ],
    },
  },
  {
    name: "Brock",
    team: "INSTINCT",
    group: "Trade Team",
    counts: [71, 9, 2, 1000, 1730, 240, 55],
    friendCode: "774509123368",
    referralCode: "M9XDH4JLS",
    fire: {
      rating: "B",
      members: [
        fighter(
          "INFERNAPE",
          40,
          [14, 13, 15],
          ["Fire Spin", "Blast Burn", "Overheat"],
          { shiny: true },
          "lc_GoFest2025_osaka",
        ),
        fighter("ARCANINE", 45, [15, 14, 14], ["Fire Fang", "Flamethrower", "Wild Charge"], {
          shadow: true,
        }),
        fighter(
          "TYPHLOSION",
          40,
          [15, 15, 12],
          ["Incinerate", "Blast Burn", "Overheat"],
          {},
          "sb_GoFest2025",
        ),
        fighter("HEATRAN", 40, [14, 15, 15], ["Fire Spin", "Magma Storm", "Earth Power"], {
          shiny: true,
        }),
        fighter("DELPHOX", 35, [13, 12, 15], ["Fire Spin", "Blast Burn", "Overheat"], {
          xxl: true,
        }),
        fighter(
          "VOLCARONA",
          40,
          HUNDO,
          ["Fire Spin", "Overheat", "Flame Charge"],
          {},
          "sb_Season20_TalesOfTransformation",
        ),
      ],
    },
  },
];

/** Added after that screenshot, for the Accounts table and the Outbox. */
const OTHERS: Example[] = [
  {
    name: "May",
    team: "VALOR",
    group: "Trade Team",
    counts: [62, 4, 1, 300, 985, 87, 12],
    friendCode: "931844057721",
    referralCode: "T3HRC6WNP",
  },
  {
    name: "Dawn",
    team: "INSTINCT",
    group: "Gym Team",
    counts: [58, 6, 0, 450, 1240, 64, 9],
    friendCode: "558716492034",
    referralCode: "V8JSK0DBU",
  },
  {
    name: "Serena",
    team: "VALOR",
    group: "Gym Team",
    counts: [66, 3, 2, 710, 540, 133, 28],
    friendCode: "340299586617",
    referralCode: "G1WZE7MTY",
  },
  {
    name: "Cynthia",
    team: "MYSTIC",
    group: null,
    counts: [79, 11, 6, 1000, 3905, 377, 94],
    friendCode: "887621430059",
    referralCode: "L6NAQ9RXF",
  },
];

/** The Outboxes in the phone screenshot, by account. */
const OUTBOXES: Record<string, ReturnType<typeof sent>[]> = {
  Ash: [
    sent("DRAGONITE", 3, { shiny: true }, "lc_GoFest2025_osaka"),
    sent("RAYQUAZA", 2, {}, "sb_Season20_TalesOfTransformation"),
    sent("MEWTWO", 1, { purified: true }, "sb_GoTour2025_black_white"),
    sent("PIKACHU", 4, { shiny: true, xxs: true }, "lc_CherryBlossomFest2025_yeouido"),
    sent("LAPRAS", 1, { gigantamax: true }),
    sent("LUCARIO", 2, {}, "sb_GoFest2025"),
    sent("TYRANITAR", 1, { shiny: true, xxl: true }, "sb_WorldSpecial_Blue"),
    sent("METAGROSS", 1, { dynamax: true }),
  ],
  Misty: [
    sent("GROUDON", 1, { shiny: true }, "sb_GoTour2026_ruby"),
    sent("SNORLAX", 2, { xxl: true }),
    sent("EEVEE", 5, { shiny: true, xxs: true }, "lc_GoFest2025_paris"),
    sent("GARDEVOIR", 2, {}, "lc_nagasaki2025"),
    sent("ZACIAN", 1),
  ],
  Gary: [
    sent("KYOGRE", 1, { shiny: true }, "sb_GoTour2026_ruby"),
    sent("GENGAR", 3, { gigantamax: true }),
    sent("MACHAMP", 2, { purified: true }, "lc_GoFest2025_paris"),
  ],
};

/** General notes, for the Accounts table's Notes column. */
const NOTES: [account: string, text: string][] = [
  ["Ash", "Save raid passes for the weekend"],
  ["Gary", "Use the Rare Candy XL on Reshiram"],
  ["Gary", "Open gifts before midnight"],
  ["May", "Add everyone in the Raid Team as friends"],
];

type Json = Record<string, unknown>;

/** Calls the app's own API as the signed-in person. */
async function api<T = Json>(page: Page, query: string, variables: Json = {}): Promise<T> {
  const res = await page.request.post(`${BASE_URL}/api/graphql`, {
    data: { query, variables },
    headers: { origin: BASE_URL },
  });
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length || !body.data) {
    throw new Error(body.errors?.map((e) => e.message).join("; ") ?? `HTTP ${res.status()}`);
  }
  return body.data;
}

/** Adds these accounts with their parties, and returns every account's id by name. */
async function addAccounts(page: Page, accounts: Example[], groupIds: Map<string, string>) {
  let ids = new Map<string, string>();
  for (const { counts, ...account } of accounts) {
    const [level, raidPasses, remoteRaidPasses, maxParticles, coins, rareCandy, rareCandyXl] =
      counts;
    const { createAccount } = await api<{
      createAccount: { accounts: { id: string; name: string }[] };
    }>(
      page,
      `mutation ($input: AccountInput!, $groupId: ID) {
        createAccount(input: $input, groupId: $groupId) { accounts { id name } }
      }`,
      {
        groupId: account.group ? groupIds.get(account.group) : null,
        input: {
          name: account.name,
          team: account.team,
          friendCode: account.friendCode,
          referralCode: account.referralCode,
          level,
          raidPasses,
          remoteRaidPasses,
          maxParticles,
          coins,
          rareCandy,
          rareCandyXl,
        },
      },
    );
    ids = new Map(createAccount.accounts.map((a) => [a.name, a.id]));
    if (account.fire) {
      await api(
        page,
        `mutation ($accountId: ID!, $members: [OwnedPokemonInput!]!, $rating: BattleRating) {
          setBattleParty(accountId: $accountId, type: FIRE, members: $members, rating: $rating) {
            __typename
          }
        }`,
        { accountId: ids.get(account.name), ...account.fire },
      );
    }
  }
  return ids;
}

async function fillOutbox(page: Page, accountId: string, entries: ReturnType<typeof sent>[]) {
  for (const { pokemon, quantity } of entries) {
    await api(
      page,
      `mutation ($accountId: ID!, $pokemon: OwnedPokemonInput!, $quantity: Int) {
        addTradeFodder(accountId: $accountId, pokemon: $pokemon, quantity: $quantity) { __typename }
      }`,
      { accountId, pokemon, quantity },
    );
  }
}

const setMain = (page: Page, id: string) =>
  api(page, `mutation ($id: ID!) { setMainAccount(id: $id, main: true) { __typename } }`, { id });

/**
 * Opens a page, waits for its accounts and pictures, and saves what's on screen, `width` pixels
 * wide. `scrollTo` is text to have just below the page's header.
 */
async function shoot(page: Page, path: string, name: string, width: number, scrollTo?: RegExp) {
  await page.goto(`${BASE_URL}${path}`, { timeout: 90_000 });
  await page.getByRole("heading", { level: 1 }).waitFor();
  // Next's dev button isn't part of the app.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important }" });
  // Its accounts have loaded (the closed side nav lists them too, hidden).
  await page
    .getByText(/^(Ash|Misty)$/)
    .filter({ visible: true })
    .first()
    .waitFor();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForFunction(() =>
    [...document.images].every(
      (img) => img.loading === "lazy" || (img.complete && img.naturalWidth > 0),
    ),
  );
  if (scrollTo) {
    await page
      .getByText(scrollTo)
      .filter({ visible: true })
      .first()
      .evaluate((el) => {
        const header = document.querySelector("[data-app-header]")!.getBoundingClientRect().height;
        window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - header - 30 });
      });
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  const png = await page.screenshot();
  const file = `${OUT}/${name}.webp`;
  const { size: bytes } = await sharp(png).resize({ width }).webp({ quality: 88 }).toFile(file);
  console.log(`${file}: ${Math.round(bytes / 1024)} KB`);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1590, height: 890 },
    deviceScaleFactor: 2,
    colorScheme: "light",
  });
  // The side nav stays closed, so the page itself fills the picture.
  await context.addInitScript(() => {
    localStorage.setItem("celadon.sideNav", JSON.stringify({ open: false }));
    localStorage.setItem("celadon.outboxView", "cards");
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/signin?next=%2Faccounts`, { timeout: 90_000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  // A new person each time (the name shown is "ash"), so a second run starts from no accounts.
  await page.getByLabel("Dev Email").fill(`ash@${Date.now()}.example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await page.waitForURL(/\/accounts$/, { timeout: 90_000 });

  const groupIds = new Map<string, string>();
  for (const { name, color } of GROUPS) {
    const { createGroup } = await api<{ createGroup: { groups: { id: string; name: string }[] } }>(
      page,
      `mutation ($input: GroupInput!) { createGroup(input: $input) { groups { id name } } }`,
      { input: { name, color } },
    );
    for (const group of createGroup.groups) groupIds.set(group.name, group.id);
  }

  await addAccounts(page, FIGHTERS, groupIds);
  await shoot(page, "/battle/fire", "battle-fire", DESKTOP_WIDTH);

  const ids = await addAccounts(page, OTHERS, groupIds);
  for (const [name, text] of NOTES) {
    await api(
      page,
      `mutation ($accountId: ID!, $text: String!) {
        createNote(accountId: $accountId, tab: GENERAL, text: $text) { __typename }
      }`,
      { accountId: ids.get(name), text },
    );
  }
  await setMain(page, ids.get("Ash")!);
  // Just tall enough for the whole table.
  await page.setViewportSize({ width: 1590, height: 866 });
  await shoot(page, "/accounts", "accounts", DESKTOP_WIDTH);

  // These Outboxes show, so somebody else is the main account they send to.
  for (const [name, entries] of Object.entries(OUTBOXES)) {
    await fillOutbox(page, ids.get(name)!, entries);
  }
  await setMain(page, ids.get("Cynthia")!);
  // A large phone: three Pokémon across.
  await page.setViewportSize({ width: 430, height: 932 });
  await shoot(page, "/outbox", "outbox-phone", PHONE_WIDTH, /^Raid Team$/);
} finally {
  await browser.close();
}
