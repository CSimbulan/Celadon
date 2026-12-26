# Celadon notes

Feature-by-feature detail that CLAUDE.md points to. Read the section for the part you're changing,
and keep it current when that part changes.

## Dev servers and tests

On Windows, stopping a parent process doesn't stop its children: an interrupted test run left
`next-server` (3 GB), MongoDB and helpers running, and two dev servers sharing `.next` made pages
reload in a loop. So `scripts/dev-memory.mts` stops its whole tree (`killTree`) when stopped, and
also when any of its launchers (tsx, npm's shell, npm, the Playwright run or terminal) disappears.
`npm run stop` stops anything still running from this folder (`--dry-run` lists it first).
Helpers are in `scripts/processes.mts`.

Playwright's `e2e/global-setup.ts` opens every page once before the tests: on a cold dev server,
first-time compiles told open pages to reload over and over, so sign-in never got clicked. When
only some test files run (`npx playwright test e2e/medals.spec.ts`), it opens only their pages, so a
single-file re-run skips most of the wait. Add each new page and test file to
`e2e/warm-up-pages.ts` (a unit test fails if a test file is missing).

Turbopack's saved dev cache is off (`turbopackFileSystemCacheForDev: false` in `next.config.ts`).
With it on, `next dev` restarting on the cache an earlier run saved (`npm run dev`, dev:memory and
e2e runs all share `.next`) sent signed-out pages into a reload loop: the dev server reported
Next's own entry chunk as changed on every page load ("restart", then "HMR hash mismatch"), so
each page reloaded hundreds of times, the warm-up's sign-in never finished, and e2e tests failed
at sign-in (vercel/next.js#100267, open in 16.4). Each dev start now compiles pages fresh on
first visit. Try turning it back on once that issue is fixed.

The cache also made `.next` grow with every dev server start and test run; at 1.1 GB
`next-server` used 5 GB of memory and pages hung on "Loading…". `npm run dev:memory` (and so the
e2e run) still prints a `[cache]` warning above 1 GB; `npm run clean` deletes `.next`
(`scripts/next-cache.mts`, `scripts/clean.mts`), refusing while anything from the folder is
running.

e2e waits 20 seconds for each page or element (`expect.timeout`), locally as on CI: six workers
signing in at once on a dev server that is still compiling can take longer than 5.

## Production (celadon.one)

Live since 2026-12-06 at https://celadon.one (Vercel Hobby). `www.celadon.one` and `http://`
redirect there with a 308; HTTPS certificates are Vercel's (Let's Encrypt, renewed by Vercel).

- **Deploys**: every push to `main` deploys production; every PR gets a preview deployment. The
  "Protect main" ruleset means only commits that passed CI reach `main`. Rollback: Vercel →
  Deployments → an older good one → Promote to Production, then fix forward with a PR.
- **Settings** (Vercel → Settings → Environment Variables; they apply only to new deployments, so
  Redeploy after changing one). Production: `MONGODB_URI` (database `celadon`), `AUTH_SECRET`,
  `AUTH_URL` (`https://celadon.one`), `BREVO_API_KEY` (key `celadon-vercel`), `EMAIL_FROM`,
  `FEEDBACK_EMAIL_FROM`, `CONTACT_EMAIL` (contact@celadon.one), `POKEMON_API_URL`,
  `POKEMON_API_KEY`, `AUTH_GOOGLE_ID`/`SECRET`. Preview: its own `MONGODB_URI` (database
  `celadon-preview`) and `AUTH_SECRET`, no `AUTH_URL` (links use `VERCEL_URL`) and no Google
  (Google needs exact callback addresses; previews show email sign-in only). Never
  `AUTH_DEV_LOGIN`.
- **Database**: Atlas project "Celadon Production", M0 cluster `celadon-prod-cluster` on AWS
  us-east-1, next to Vercel's `iad1` function region. Users `celadon-prod` (readWrite on
  `celadon`) and `celadon-preview` (readWrite on `celadon-preview`); Network Access `0.0.0.0/0`
  (Vercel has no fixed IPs). M0 has **no backups** yet (open follow-up). The local dev database is
  a separate Atlas project ("Celadon").
- **Google**: OAuth client "Celadon Production" (origin `https://celadon.one`, redirect
  `https://celadon.one/api/auth/callback/google`). The consent screen stays in Testing: apps asking
  only for openid/email/profile let anyone sign in without publishing.
- **Email**: Brevo with celadon.one authenticated (brevo-code TXT, DKIM CNAMEs `brevo1`/`brevo2`,
  DMARC `p=none`); "Block unknown IP addresses" must stay off or Brevo refuses Vercel. DNS is at
  Namecheap, which also forwards contact@. At launch Gmail put the emails in spam (new domain; SPF
  doesn't include `spf.brevo.com` yet): open follow-up.
- **Pokémon data**: pokemon-go-api sleeps on Render's free tier (about 30 s to wake), but nobody
  waits for it: every deployment carries a copy of the list, and a newer one is fetched in the
  background (see Pokémon data). Only the first look at raid bosses after a `RAID_CACHE_ID` change
  waits.
- **Checks from outside**: `GET /api/health` (`{"ok":true}`, or 503 naming missing settings or the
  database); `GET /api/auth/providers` lists the callback addresses. Don't `HEAD` `/api/auth/*`
  (Auth.js logs `UnknownAction`).

## Theme

- Nine choices on the Settings page (`ThemePicker.tsx`), saved per device: System, Celadon
  (`light`), Forest (`dark`), Frost, Seafoam, Sky, Midnight, Charcoal, Royal. Each theme's colors
  are `THEME_PALETTES` in `src/brand.ts` and a `:root[data-theme="<id>"]` block in `globals.css`;
  `src/brand.test.ts` checks the two match, every text color's contrast, and that the dark variant
  lists exactly the `scheme: "dark"` themes. To add a theme: its id in `THEMES` / `THEME_LABELS`
  (`src/lib/theme.ts`), a palette, a CSS block (same values), and its id in `@custom-variant dark`
  if dark. Save buttons (`bg-celadon-blue`, `text-on-blue`) follow the theme's `--save`; gold and
  the rank colors are the same in every theme. The ids `light` / `dark` predate the names.
- The Celadon and Forest themes, described below, were the original light and dark modes.
- `src/brand.ts` and the tokens in `src/app/globals.css` hold the theme. Light mode: the page is
  celadon green #ACE1AF and everything on it (top bar, tables, cards, dialogs, menus, native
  dropdown lists) is sage green #8CB88E (`bg-surface`); text boxes are white (`bg-field`). Main buttons are
  deep green #2C6E5A (white text). Dark mode: a dark celadon page with #ACE1AF main buttons (dark
  text). Save buttons are celadon blue #A3D5E4 with dark `on-blue` text and a thin border; gold
  (`gold`, dark `on-gold` text) marks the active tab, avatar ring and lucky friends. Text uses
  `brand-text`/`blue-text`/`gold-text`/`danger-text`/`muted` (never Tailwind's `text-red-700`
  and the like, too faint on sage), dark enough for both the page and the surface. Checkboxes,
  autofill, scrollbars and native dropdown lists are themed in `globals.css`; `not-found.tsx` and
  `error.tsx` replace Next's white built-in pages.
  Contrast is tested in `src/brand.test.ts`; keep the two files in step.
- Tailwind runs through PostCSS (`postcss.config.mjs`, `@tailwindcss/postcss`), as Next's CSS
  guide sets it up. The `@tailwindcss/turbopack` loader it replaced served every `globals.css`
  change one save late in `next dev`, so CSS edits seemed to need a restart.
- The theme is chosen per device on the Settings page (`src/lib/theme.ts`,
  `src/client/theme.ts`, localStorage `celadon.theme`); **Celadon is the default**, whatever the
  system setting, and System switches between Celadon and Forest. An inline script in the root
  layout sets `data-theme` on `<html>` before the first paint (Next's "preventing flash" guide);
  `globals.css` keys the tokens and Tailwind's `dark:` variant (every dark theme) on it, so use
  `dark:` as usual.
- The browser's address-bar color (`viewport.themeColor` in `layout.tsx`) follows only the
  system's light / dark setting, not the chosen theme.
- `next.config.ts` has `cacheComponents` off on purpose (matches Maple Flow).

## Landing page (`src/app/page.tsx`, `src/client/landing/`)

- For signed-out visitors, in two sections: the first (words, Create Account, Log In and the app)
  fills the screen, and Learn More scrolls to the second, the cards.
- From 1024px (`lg`) the app is beside the words. Below that it's under them: the same picture,
  wider than the screen, running off the right edge and fading out above Learn More. It gives up
  its height first, so the section fits phones from about 640px tall (browser bars showing).
- On phones (under `sm`) the cards are rows in a list, with shorter text (`short`) and the same
  pictures scaled down (`zoom`), so all seven fit a screen of about 720px.
- It keeps its own deep green in every theme: `data-landing` on its `<main>` makes `globals.css`
  set `LANDING_PALETTE` (`src/brand.ts`) on `<html>`, so buttons, scrollbars and the rest follow.
  `src/brand.test.ts` checks it like a theme, plus the text on `LANDING_GRADIENT`.
- `AppShots.tsx` draws the browser windows and phone; everything in it is sized from its own width
  (`cqw`), and the page fits that width to the screen's width and height.
- The screenshots are the real app with example data, and the page says so. To retake them after
  the app's look changes: `npm run dev:memory:pokemon` in one terminal, `npm run images:landing` in
  another (`scripts/landing-screenshots.mts`, which also holds the example accounts). It only talks
  to `localhost`. Check the new pictures before committing them.
- The gradient and rings are one fixed layer behind both sections, so they stay put while the page
  scrolls. The cards are solid, so the rings don't run through their text.
- The cards (`FeatureCards.tsx`) use game pictures from Cloudinary. The Lucky and Traded symbols
  (`GameSymbols.tsx`) are SVGs redrawn from the owner's screenshots of the game; the raid emblem
  (`raid.webp`) is the owner's picture.

## Sign-in (`src/server/auth/`, `src/app/auth-actions.ts`)

Ported from Maple Flow without GitHub, account linking or avatar choice. Auth.js 5 with JWT
sessions and no database adapter: the `jwt` callback calls `recordSignIn` (`accounts.ts`), which
upserts the user by email and stores `uid`, `sv` (session version) and `verified` in the token.
Pages call `requireUser(ownPath)` (`session.ts`), which redirects to `/signin?next=…`; only
same-site paths pass `safeReturnPath`. After sign-in people land on `HOME_PATH` (`/home`).

- Google (when `AUTH_GOOGLE_ID`/`SECRET` are set), email + password (Credentials id `password`),
  and a dev login (`AUTH_DEV_LOGIN`, never in production).
- **An email only joins accounts once it's proven**: Google emails count only if Google verified
  them; password sign-ups start unconfirmed (`emailVerifiedAt: null`) and get an emailed link; a
  verified Google sign-in on an unconfirmed account takes it over (password removed,
  `sessionVersion` bumped). Sign-up for an email that already uses Google emails a set-password
  link instead of setting one.
- Emailed links store only a SHA-256 of the token (`EmailToken`, TTL, one per user and kind, at
  most one email a minute). `email.ts` sends through Brevo; without `BREVO_API_KEY` it logs the
  email and keeps it in an in-memory outbox that tests and the dev-only `/api/dev/last-email`
  read.
- Limits: 10 wrong passwords per email per 15 minutes (`SignInFailure`), counting wrong current
  passwords on Settings' Change Password (`changePassword` goes through `checkPassword`); 5
  sign-ups and 5 password emails per hour per IP (`hitLimit`, `RateLimit`; no limit locally
  without an IP). Only a form that passes its checks counts (`checkSignUp`, `checkEmail` run
  first), so typos don't use up the hour.
- The reset-password page takes the token out of the address bar once the form has it
  (`ResetPasswordForm`), so it isn't kept in history. The verify-email page says "already
  confirmed" when a used link is opened by someone signed in and confirmed.
- **Delete Account** (Settings, `DeleteUserSection`): typing the account's email enables Delete;
  `deleteUserAction` checks it again on the server, then `deleteUser` (`src/server/delete-user.ts`)
  deletes every document with an `ownerId` (so new tracker models are covered without changes),
  their emailed links, wrong-password count and feedback count, then the user, and signs out to
  `/?deleted=1`. Tested in `graphql.test.ts`.
- `[auth][error] CredentialsSignin` in the log after a wrong password is harmless noise.
- A session cookie can outlive its user (another database locally, a deleted account) for up to
  five minutes. Pages that send signed-in people away (`/`, Sign In, Create Account) use
  `signedInUserId()`, which checks the user exists; plain `auth()` there bounced back and forth
  with `requireUser`. A cookie made with a different `AUTH_SECRET` (dev:memory makes its own) is
  ignored with one short log line (`src/server/auth/log.ts`).
- The account menu's Sign Out calls the server action directly: a `<form>` inside a Headless UI
  menu item is unmounted before it submits.

## Loading a page's data (`src/server/page-data.ts`, `src/client/page-queries.ts`)

- On a full page load, the server starts the page's queries itself and streams each answer right
  behind the page in the same response, so the browser doesn't come back for them. `AppShell` gets
  the page's own `path`; `pageQueries(path)` lists what it needs. **Give a new page its queries
  there** (a unit test covers tabs and tools). Without them it still works, but shows Loading while
  it asks the API.
- Pages still use `useQuery`. `answerFromPage` (`src/client/apollo/client.ts`) answers their first
  questions with what came along: once each, for 10 seconds, and never after an edit. A query that
  failed or took over 3 seconds comes as null, and the page asks the API as usual.
- The server only does this for page loads (`Sec-Fetch-Dest: document`), when the browser has
  nothing yet. Inside the app, a click on a link starts the next page's queries at once
  (`preparePage`, from `Providers`), and questions wait for edits still being saved
  (`askAfterEdits`): otherwise an older answer could undo what was just changed on screen.
- A page refreshed while an edit is still being saved can come with the value from before it. So
  the browser keeps until when it was saving (`celadon-editing-until` in localStorage), and a page
  that started loading before then ignores what came along and asks the API (`editedDuringLoad`).
- Pages are still rendered on the server as Loading, on purpose: what they show depends on the
  device (time zone, saved sorting and views). `Loading` stays invisible for its first 0.4 seconds.
- Answers travel as JSON text, not objects: React goes through objects value by value, which made
  Home (1.5 MB) slower than asking the API. Home's tracker sections are `later`, after the rest.
- In development the queries run outside React's render (`src/server/outside-render.ts`): there it
  records a stack trace for every promise, which made Home take 6 seconds.
- To measure a change here, use a production build with a throwaway database and look for real
  content, such as an account's name: `next dev` is mostly script loading, and an error message
  also ends Loading.

## GraphQL limits (`src/server/graphql/limits.ts`, `yoga.ts`)

- `queryLimitsRule` refuses (`QUERY_TOO_LARGE`) an operation deeper than 10 fields, with more than
  300 fields (fragments counted each use) or 10 aliases, or with a list of one type inside a list of
  the same type (`me.notes → account → notes`: without it a few levels over a few notes took 88 s).
  `test/graphql-limits.test.ts` runs every operation in `operations.ts` through it: a new operation
  that trips it needs reshaping, not a higher limit.
- The Yoga server refuses POSTs that aren't JSON (415), so a form on another site can't run a
  mutation with someone's cookie, answers no CORS request (`cors: false`; Yoga's default allowed
  any origin with cookies), and turns introspection and GraphiQL off in production. Errors carry
  only the first Zod message (`parse` in `errors.ts`), not Zod's "✖ … → at" summary.
- Per-person caps (`checkRoom` in `schema.ts`): `ACCOUNT_LIMIT` 1,000, `GROUP_LIMIT` 100,
  `NOTE_LIMIT` 5,000, `OUTBOX_ENTRY_LIMIT` 5,000 (wishlist columns already had `COLUMN_LIMIT`).
  Every mutation that adds one checks, including bulk accounts and import (counted from the file
  before anything is saved).
- Vitest inlines Pothos, Yoga, Envelop and graphql-tools (`vitest.config.mts`) so they share one
  copy of graphql; otherwise Yoga fails with "another module or realm".

## Accounts, sorting and groups

- Account order: fractional `position` keys (`src/lib/position.ts`, from Maple Flow); `moveAccount`
  takes neighbour ids. Column sorts are `src/lib/account-sort.ts`, remembered per device in
  localStorage (`celadon.accountSort`). Rows drag only by their grip.
- Counts with a time (`TRACKED_COUNTS` in `src/lib/accounts.ts`: raid passes, remote raid passes,
  Max Particles, coins, Rare Candy, Rare Candy XL): the server sets `<count>UpdatedAt` when `updateAccount` changes the number
  (the same number doesn't count) and when `createAccount` gets one above 0. General shows it as
  the cell's tooltip (`describeUpdated` in `src/lib/updated.ts`, worked out on hover so it's
  current and SSR-safe). Accounts saved before coins (or Rare Candy) existed read them as 0.
- The six counts' headings are the items' pictures (`ITEM_ICONS` in `game-images.ts`, Cloudinary
  `Pokemon-Go-Assets/items`, uploaded with "Unique filename" off; the Rare Candies from the Fandom
  wiki, the rest from `pogo_assets`: `Item_1402`, `Item_1408`, `mp_pack_mulit`, `Item_COIN_01`), with
  the name as alt text and tooltip. The files have different amounts of empty space, so Cloudinary
  trims them (`trim`) and each is fitted into the same 36×28 box (`HEADING_IMAGE`): that's what makes
  them look the same size.
- General's table fits 1440px with the side nav open (checked in `e2e/accounts.spec.ts`, with
  four-digit counts and five-digit coins; a bigger number widens its column): the counts have picture
  headings in narrow columns, number columns use `px-1.5`, the name column has room for a typical
  15-character name (`NAME_MAX`, Pokémon GO's trainer name limit) and its marks (only all-W/M names
  are cut short), cells use `px-2`. Check the width again when adding a column.
- Tables (General, Battle Parties, Lucky Chart, Unown, Wishlist, Medals) box groups and drag like the card pages:
  both use `useGroupedDrag` and `GroupedDragContext` (`Groups.tsx`), so every fix there applies to
  both. `DraggableRows.tsx` draws a table's runs, one `<tbody>` each: a group's box (2px border in
  its color, a background of its `GroupColorInfo.tint` (a pastel in light themes, a deep shade in dark ones) at full strength (`GROUP_TINT_PERCENT`), a label row that drags the whole group, its accounts' rows sliding inside) or
  a single account. Inside a colored box every `--border` line takes the group's color
  (`GROUP_LINES`). The box's top and bottom are the tbody's borders, but its sides are inset
  shadows on cells (name cell: `groupStripStyle` "left"; last cell; the pinned label's `before:`
  line), because a collapsed side border stays put when pinned cells scroll, shows through the
  pinned header and doubles the name cell's line. Don't make the tbody `relative`: Firefox then
  drops its rows' collapsed borders. Sticky cells use `bg-clip-padding` so they don't cover half
  of the row lines; column lines next to pinned header cells are inset shadows too (Medals). The
  table's last group gets rounded bottom corners only when the table doesn't scroll sideways: an
  outline portaled into the table's `relative` scrolling box (`useRoundedBottom`).
  `TableDragContext` wraps the whole `<table>` (dnd-kit adds hidden `<div>`s).
  The lifted copy is a compact name card (or the group's label and names), kept inside the table's
  scrolling box (`keepInView`); a whole row wouldn't line up outside the table. Sticky cells take
  `row.cellBg` so they match the box. A drag while sorted another way saves the order shown as the
  tab's own order and switches to it (Your Order on General).
- Every other page has a Sort By dropdown (`SortBy.tsx`, `usePageSort`, `sortForPage`),
  remembered per device as `celadon.sort.<page>`: Same as General (follows General's current
  sort, the default for Lucky, Unown and Medals), the page's own drag order (Battle Order / Outbox
  Order, the default there; Lucky Order / Unown Order / Medal Order, `ownByDefault: false`), Name, Team, Group,
  Level and one page count (Lucky
  Friends, Letters Caught, Platinum Medals, Top-Rated Parties, Party Rank, Pokémon Count). Page
  queries take `...SortFields` (General's fields and `generalPosition`). Card pages box each run
  of one group's accounts in every sort; dragging while sorted another way than the page's own
  order (`GroupedAccountList`'s `ownOrder`) saves the order shown (with the drag) as the page's
  own order and switches the Sort By to it (`onUseOwnOrder`).
- Cells edit in place (`EditableCell`): Enter or leaving saves, Escape cancels, an invalid value
  stays open with its error shown inside the cell (a floating one was clipped by the table's
  sideways scroll).
- Names (accounts, groups, group tags, note tags) are stored trimmed with runs of spaces made one
  (`cleanName` in `src/lib/names.ts`, via `.overwrite` in their Zod schemas) and compared ignoring
  case (`nameKey`). No two of an owner's accounts share a name that way (`checkAccountNameFree` on
  create and rename), since Import and Create Bulk Accounts skip by it.
- Account groups (`src/lib/groups.ts`, `AccountGroup` model, `GoAccount.groupId`): an account is in
  at most one group; names are unique per owner ignoring case (`nameKey`). Groups are edited only on
  the General tab (the Group section of each row's ⋮ menu, `GroupDialogs.tsx`); deleting one leaves its accounts in no group.
  Box color: the picked `GROUP_COLORS` swatch, else a darker team color when every member shares a
  team, else neutral (`groupColor`). Card pages (battle type pages, Outbox) draw through
  `GroupedAccountList` (`Groups.tsx`; every drag, card or box, shows a lifted copy following the
  pointer, a `DragOverlay`, with a faded placeholder where it will land; top-level moves re-lay the
  order out live in `onDragOver`, only once the pointer has moved `MOVE_AGAIN_PX` since the last
  change (else the re-layout can flip an item back and forth until React's maximum update depth
  error); cards inside a box slide): `groupRuns` splits the ordered accounts into runs of one group
  (a labelled box, even for one account) and single accounts; dragging a box's label sends
  `moveAccounts` (the run as one block); a card moves inside its box, or out of it between top-level
  cards and boxes (the other cards and boxes make room as it moves): it keeps its group and shows in
  a one-card box there, which merges back when dropped next to the rest of its group. The Outbox
  has its own order (`positions.TRADE`). Dragging is off while a filter hides accounts. Tables show
  `GroupChip` plus a 3px color strip (`groupStripStyle`).
- Side nav (`SideNav.tsx`, in `AppShell`): Groups then Accounts (team emblem, General order;
  groups by their first account, then empty ones, `groupsInOrder`), from its own `SideNav` query
  that the cache keeps current. Docked at `lg`+, a Headless UI drawer below; the top bar's menu
  button hides or opens it. Open/collapsed state per device in localStorage (`celadon.sideNav`,
  `src/lib/side-nav.ts`); an inline script in the root layout marks closed parts on `<html>`
  before the first paint and `globals.css` hides them, so a hidden nav doesn't flash open.
  Its empty text is "None yet." so it doesn't clash with page text in e2e tests; its lists have
  no accessible name (the battle page's list is named "Accounts").
- Side nav filters: each item links to the page you're on filtered to that group or account,
  `/<tab>/<id>` (`/outbox/<id>`, `/battle/<id>` for the grid, `/battle/fire/<id>`); off the tabs
  (Settings) it goes to `/accounts/<id>`. Paths are read and built in `src/lib/scope-path.ts`;
  `src/lib/scope.ts` picks the accounts (one, or a group's, bulk ones included). The picked item
  is lit with a gold bar, and clicking it again clears the filter. The top tabs and the battle
  type links keep the filter. `/battle/[slug]` is either a party type or an id (words vs 24 hex
  digits). Each `[id]` page 404s on a malformed id and passes `scopeId` to the tab component,
  which uses `usePageScope` (`Scope.tsx`): its bar ("Filtered to", Show All, or "isn't here any
  more" for a deleted id), and the accounts. While filtered, Show bulk accounts and the group
  filters are hidden; for one account Sort By and dragging are too (a group keeps them). The
  search stays, without group chips. Lucky Chart filters rows only (every account stays a
  column); General's notes feed shows only the picked accounts' notes.
- Note categories became tags (see Notes and tags). Adding a Pokémon from an empty battle slot can
  include notes (`PendingNotes`), created one by one right after the Pokémon is saved (each leaves
  the list once created, so a retry sends only the rest). Add Account can pick a group or name a
  new one, and write General notes: one `createAccount` call (`groupId` / `newGroupName` /
  `notes`) checks all of it before saving anything, so a bad note or taken group name leaves no
  half-made account or empty group. The notes get `createdAt` 1 ms apart to keep their order.
- Bulk accounts (`GoAccount.bulk`): throwaway accounts, hidden on every page until that page's
  "Show bulk accounts" switch is on (`useBulkFilter` in `BulkToggle.tsx`, per device as
  `celadon.showBulk.<page>`; only shown when there are bulk accounts). It filters before sorting
  and doesn't turn dragging off: moves use neighbour ids, so hidden accounts keep their places.
  Add Account has a Bulk Account checkbox; Create Bulk Accounts (`BulkAccountsDialog.tsx`,
  `createBulkAccounts`) makes prefix + each number from 0 or 1 to the last, padded to N digits
  (`bulkNames`, at most `BULK_MAX`), skipping names the owner already has (ignoring case); a new
  group is only made if an account is. Rows' ⋮ menu marks or unmarks one. The side nav lists
  them in their own Bulk Accounts section, collapsed by default.
- Favorites and the main account (`GoAccount.favorite`, `GoAccount.main`): rows' ⋮ menu on
  General has Mark as Favorite and Mark as Main. A star (`FavoriteStar`) and a gold Main tag
  (`AccountMarks.tsx`) show beside the name on General and in the side nav. Favorites Only
  (`GroupFilterBar`, `passesGroupFilter`) keeps starred accounts and accounts in starred groups,
  and shows once there's a group or a starred account. The group tag dropdown that sat beside it
  was removed (the owner asked): every search's text matches group tags instead (`accountText`).
  There's at most one main account per owner
  (a unique partial index on `{ ownerId, main }`): `setMainAccount` unmarks the old one (which
  keeps its star and place), stars the new one and moves it to the top of the General order once
  (it can be dragged away after). The main account can't be unstarred (`updateAccount` refuses).
- Lucky Chart (`/lucky`, `LuckyChart.tsx`): a `LuckyPair` document exists only while two accounts
  are lucky friends, unique per owner by `pairKey` ("<id>:<id>", sorted). Don't put a unique index
  on the `accountIds` array: that would allow only one lucky friend per account. Table view:
  wider screens show a grid (Headers switch: Horizontal, Diagonal, Vertical), phones one
  account's list; both use the same "Ash and Misty" toggle buttons. Past
  `LUCKY_TABLE_MAX_CELLS` (rows × columns, 3,600) wide screens get the one-account list too, with a
  note to search (300 accounts as a table took ~35 s and 560k elements; the list loads in ~2 s). Cards view (all widths):
  each account's lucky friends with a remove button and a count of open Lucky notes (no notes
  button). Hide duplicates (off by default, not saved) lists a pair only on the earlier card in
  the current order, hides cards left empty and turns dragging off. View and Headers are saved
  per device (`celadon.luckyView`, `celadon.luckyHeaders`).
- `/lucky/<account id>` (picking an account in the side nav) is that account's own page,
  `LuckyFriends.tsx` (`LuckyChart` hands over once the scope is one account; a group keeps the
  filtered chart). Instead of the Filtered to bar it has a small Lucky Chart back button and the
  heading "<name>'s Lucky Pairs" (the bar shows only if the account is gone). It shows what the
  account still needs from its Wishlist, then its lucky
  friends with what they still need, as Outbox-like rows (List) or cards (Cards, saved as
  `celadon.luckyFriendsView`). Each Pokémon has the Wishlist's boxes (`WishBoxes.tsx`, shared
  with the Wishlist), so trades can be ticked off there. A friend's name links to their page; ×
  unmarks the pair; the header counts open Lucky notes (no notes button). The chip search picks
  friends (account chips) and Pokémon in both the account's row and its friends'. No dragging.

### Chip search

- Outbox, Battle Parties (grid and type pages) and Wishlist share one Search box:
  `useAccountSearch` (`AccountSearch.tsx`) gives the box (`ChipSearch.tsx`) and matchers; the
  rules and parser are pure, in `src/lib/search-chips.ts` (unit tested). Typing suggests accounts,
  groups, teams (not No Team) and the page's tags (its own flags plus Legendary, Mythical, Ultra
  Beast, Costume), plus "Search for “…”"; each pick is a chip, Backspace in an empty box removes the
  last. Typed text searches at once. Account and group chips follow renames and drop out when
  deleted or hidden. Dragging is off while anything is picked or typed.
- Text (typed or a chip) matches a Pokémon's name with its tags, its whole dex number, data tag
  labels, and the account's name, group, group tags and team (not No Team). One text chip can combine parts
  (`parseExpr`): "," is or, "&" is and, read left to right with neither first; brackets group.
  Each part is plain text. Combined text only offers itself as a suggestion.
- Two ways to combine chips: the Outbox ORs everything (`matchesAny`, the owner asked). Pages of
  accounts against Pokémon (`matchesAccount` + `matchesPokemon`): account, group and team chips
  pick accounts, tag and text chips pick Pokémon, so Ash + "mewtwo" is Ash's Mewtwo. Accounts
  picked by a chip (or in a picked group or team) always show, even with no matching Pokémon.
- Battle Parties grid: accounts without a matching party are left out; parties without a matching
  Pokémon fade (like Needs Work Only); the phone list hides them. Type pages: accounts whose party
  has no match are left out; non-matching Pokémon fade. Wishlist: rows by account chips (and having
  a matching column), columns by tag/text chips; Needed counts only the columns shown.
- The suggestion list isn't modal (`modal={false}`) and is named "Suggestions": while it's open
  the page must stay reachable (it stays open when picking several).
- Pages without Pokémon (General, Lucky Chart, Unown, Medals, and new ones like them) use
  `useAccountsOnlySearch`: the same box without tags. Text matches the account's name, group, group
  tags, team and friend or referral code (the page's query must load both codes). `matches` ORs every chip.
  General and Unown hide accounts that don't match; the Lucky Chart hides rows only (every account
  stays a column, and on phones a friend in the list).
- A page with its own things passes them as `items` (kind "item", named by `itemLabel`). Medals
  does this: medal and text chips pick medals (name, description, category), account chips pick
  accounts, like the Wishlist (`matchesAccount` + `matchesItem`). It replaced the medal-name box.

## Export and import

- General → Export Accounts downloads `<display name or email before @>_account_data_<local
date>.json` (`exportFileName`). Import Accounts previews (`importPreview`) then saves
  (`importAccounts`). File format, checks and limits: `src/lib/account-transfer.ts` (version 1);
  server work: `src/server/graphql/account-transfer.ts`.
- The file holds every account with all its tab data, plus groups, note tags, Wishlist columns,
  medal definitions and Currently Working On boards (`workingOnBoards`, filters by tag and account
  name; each pinned note's `pin` is its board's index and its order there). Links go by name
  (accounts, lucky friends, groups, tags, boards, own medals), by
  Pokémon-with-tags (Wishlist columns) or by key (built-in medals), so a file fits any login.
- Import adds only names the owner doesn't have (ignoring case) and brings along only the groups,
  tags, columns and medals those accounts use; built-in medal targets only where unchanged. Boards
  the owner has no board named like are added (up to the limit; the owner's own keep their
  filters), and pins go after each board's own, in the file's order. Kept
  Pokémon get new ids (their notes follow). One main at most. If a write fails, what was added is
  removed. After importing, the dialog resets Apollo's cache (the "aborted" error that reset gives
  in-flight requests is ignored).
- **New per-account data must be added to both `buildExport` and `importAccounts`** (and to
  `deleteAccountsAndData`), or exports silently leave it out.

## Feedback

- Account menu → Send Feedback opens `/feedback?from=<page>`. The form (`FeedbackForm.tsx`) has
  Type (Bug Report / Idea / Other), Area (preselected from `from` by `areaForPath`), Subject,
  Message, Steps to Reproduce (bug reports only) and "You can reply to me at …" (Reply-To).
  Hidden fields add the browser, window size, theme and `from`; the server adds the user, the app
  version (`appVersion()`: Vercel commit and environment, else "local") and the time.
- `sendFeedbackAction` (`src/app/feedback-actions.ts`) → `sendFeedback` (`src/server/feedback.ts`,
  framework-free, tested) → `feedbackEmailMessage` + `sendEmail`. Validation and limits are in
  `src/lib/feedback.ts`. It goes to `contactEmail()` (`CONTACT_EMAIL`, contact@celadon.one live);
  without a Brevo key it lands in the outbox and `/api/dev/last-email?to=` like the auth emails.
  It's sent from `FEEDBACK_EMAIL_FROM` (`EMAIL_FROM` if that's empty), so it doesn't share a
  sender with the confirmation and password emails (`sender: "feedback"`, `senderFor`).
- To send for real locally: put `BREVO_API_KEY`, `EMAIL_FROM`, `FEEDBACK_EMAIL_FROM` and
  `CONTACT_EMAIL` in `.env.local` and run `npm run dev:memory:email`.
- Limit: 5 per signed-in user per hour (`FORM_LIMITS.feedback`, keyed by user id, so it also
  applies locally). Nothing is stored apart from that count. `/privacy` describes what's sent.
- Only confirmed emails can send (`sendFeedback` returns `unconfirmed`; the page shows
  `ConfirmEmailToSend` with Resend Link instead of the form): bots signed up with addresses they
  couldn't open and sent feedback through it.
- Honeypot (`src/lib/honeypot.ts`, `HoneypotField`): a hidden `website` field on Create Account
  and Send Feedback. **Report-only for now**: a filled one logs `[bot-check]`, sets
  `signUpHoneypot` on the user at Create Account, and adds a "Bot Check" line to the feedback
  email; nothing is refused. A to-do card is to look at the bot accounts and decide on blocking.

## Notes and tags

- In the tables' row headers (Battle Parties grid, Lucky Chart table, Wishlist List, Unown table,
  Medals) the account's name is the notes button (`NotesName.tsx`): clicking it opens the page's
  notes, and open notes show as a small gold circle with their count on the name's top right
  corner (the same badge as a Pokémon tile's note count). Its accessible name stays "<Page>
  notes for <name> (N open)". Phone lists and cards keep the note icon button.
- A note belongs to one account and one tab, has High/Normal priority, any number of the owner's tags (`tagIds`) and
  an optional due date (`dueAt`, shown "Finish by: Aug 8 7:00 PM" in the viewer's time zone, red
  when overdue). It's picked as a date and an hour (`DueDateFields` in `Notes.tsx`).
- Sub-tabs (`NOTE_SUB_TABS` in `src/lib/notes.ts`): a note can also be on part of its tab,
  `subTab` (a party type on BATTLE, `BULK` on TRADE), and a Battle note on a type can be on one
  Pokémon of that party (`ownedPokemonId`, the member's stable id). They're set from where the
  note is written (`AddNoteForm`/`NotesDialog` `subTab`, `BattlePartyDialog`,
  `PokemonDetailsDialog`, the Outbox's Bulk page) and changed in Edit (Tab / Sub-Tab / Pokémon,
  `NoteLocationFields`; a new tab clears the rest, a new sub-tab clears the Pokémon; the server's
  `noteLocation` checks them, and a Pokémon must be in that party). Pokémon notes saved before
  sub-tabs have no `subTab`: `Note.subTab` works it out from the party holding the Pokémon, and
  `Note.ownedPokemon` gives its name. Which notes a page counts and lists is `noteOnPage`: a type
  page or Edit Party only that type's, the Battle grid every Battle note, the main Outbox page
  only notes on no sub-tab, Bulk only Bulk's. Notes on one party Pokémon count on its type like
  any other (party badge, Edit Party list, the account's Battle notes) and also on the Pokémon's
  card; lists show their breadcrumb so the Pokémon is named.
- Where a note is shows as breadcrumb links (`noteLinks`, `NoteLocation`), scoped to its account:
  `/battle/<account>` › `/battle/fire/<account>` › `/battle/fire/<account>?pokemon=<id>`, which
  opens that Pokémon's details (`BattleTypeView` `openPokemon`; closing drops the query).
- Order everywhere (`compareNotes` in `src/lib/notes.ts`): open before done, High first, then due
  soonest first, then notes without a due date, newest first.
- Tags are a collection (`NoteTag`, unique name per owner, ignoring case, at most 50) managed on
  `/tags` (avatar menu → Tags; `TagsManager.tsx`, `ColorPicker.tsx` with Hue / Shade / Lightness
  bars and a Hex box). Each chip's text is white or pure black, whichever contrasts more
  (`tagTextColor`; pure black so any color reaches 4.5:1, tested over a sweep of colors).
- Seeding: the first time an owner's tags load (`noteTagsOf` in `src/server/graphql/note-tags.ts`,
  behind the `noteTagsByOwner` loader), they get `DEFAULT_NOTE_TAGS` (the old fixed categories),
  and notes still holding an old `category` get the matching tag and lose the field; then
  `noteTagsSeeded` is set, so deleting every tag leaves none. `tagsOfNote` also maps a leftover
  `category`, for notes read earlier in the same request.
- Deleting a tag `$pull`s it from every note; the mutation returns `me { noteTags notes { tags } }`
  so Apollo updates every list.
- `NotesDialog` has a "Show notes from every tab" switch: on by default on Accounts, off elsewhere,
  reset each open (inner `AccountNotes` keyed by account). Notes on one Pokémon show there too.
- Unsaved notes: `useUnsavedNotesGuard(onClose)` gives a dialog `guard` (context wrapper),
  `requestClose` and a "Discard Changes?" `confirm`; note boxes call `useReportUnsaved(dirty)`
  (`AddNoteButton` / `PendingNotes`: `draftUnsaved`; `NoteItem`: an edit with changes). Used by
  `NotesDialog`, `BattlePartyDialog` and `PokemonDetailsDialog`; boxes outside a guard report to
  nothing. `useUnsavedNotes()` is the bare registry (`guard`, `anyUnsaved`), for Add Account's own
  Discard Changes.
- Writing a note: `AddNoteButton` (lists that save as you go) and `PendingNotes` (create forms:
  a list created with the account / Pokémon) both open `AddNoteDialog`, a nested dialog with Cancel
  / Save. Closing it keeps the draft (held by the button), and the outer dialog's guard still
  counts it. `hint` says when the note saves differently from the dialog behind (Edit Party and
  Pokémon details: straight away, without their Save). The dialog's form stops its submit event,
  since React passes it up through the portal to Add Account's form.

## Home

- `/home` (`HomeTab.tsx`) is where sign-in lands (`HOME_PATH`) and the first tab; `/` stays the
  signed-out landing page. It follows the side nav filter (`/home/<id>`) like every tab. The
  Accounts tab (`/accounts`, once called General) keeps its full notes feed; the note tab value is
  still `GENERAL` and General's stored names (`generalPosition`, `celadon.accountSort`) stay.
- Currently Working On (`WorkingOn.tsx`, rules in `src/lib/working-on.ts`, tested) is first, above
  the tab chips (which don't filter it; the side nav filter does). The owner's boards are
  `workingOnBoards` on the user (name + filter: `tagIds`, `tabs`, `accountIds`, `highOnly`), seeded
  with one "Pinned" board on first read (`boardsOf`), at most `WORKING_ON_BOARD_LIMIT` (12), never
  fewer than one. A pin is on the note (`pin: { boardId, position }`, fractional positions like
  account order); `pinNote` with neither neighbour puts it at the top of the board (default: the
  first), `updateNote done: true` clears it, and deleting a board moves its pins to the end of the
  first board left. A board with a filter also lists open notes pinned nowhere that match every part
  set (any value of a part), under "Matching the filter". Notes drag by their grip
  (`NoteItem sortable`) within and between boards (drag ids are `<board>|<note>`, since a note can
  match several boards); dropping pins it between the pinned notes around it. The pin button
  (`NoteItem`, every note list) pins to the first board, or to the board it's shown on. Deleting a
  tag or account `$pull`s it from board filters. Boards and pins are in the export file (Export and
  import).
- Count tiles (Overdue, Due This Week, High Priority, Open Notes, Stale Counts) jump to their
  section. Sections: Overdue and Due Soon (`DUE_SOON_DAYS` 7), High Priority (High notes not already
  above), By Tag (a card per tag with open notes), Account Summary (count totals without bulk
  accounts; accounts none of whose counts changed in `STALE_DAYS` 14, leaving out ones added in
  that time). Grouping is pure, in
  `src/lib/home.ts` (tested).
- Tracker sections (`HomeTrackers.tsx`, summaries in `src/lib/home-trackers.ts`, tested), in tab
  order before Account Summary, each its own `HOME_SECTIONS` value: Lucky Friends (not lucky with
  the main account; with no main, accounts with no lucky friends), Battle Parties (types not made,
  unranked, or C/D), Wishlist (Needs + Replace per Pokémon, most accounts first), Unown (letters with
  no Unown of any kind, fewest missing first), Medals (counted entries closest to their next tier)
  and Gyms (longest held first). Each runs its tab's own query only while shown (shared cache),
  lists 8 rows then "and N more", and covers `trackerAccounts`: bulk accounts left out unless Home is
  filtered from the side nav.
- Customize Home saves `homeSettings` on the user as what's hidden (`hiddenSections`,
  `hiddenTabs`, `hiddenTagIds`), so new tags and tabs show. `updateHomeSettings` replaces all three
  and drops tag ids that aren't the owner's; `deleteNoteTag` pulls the id. The tab chips on the
  page and "Show hidden tags" change only the current visit.
- e2e: `home-tab.spec.ts` (`home.spec.ts` is the signed-out landing page).

## Battle parties

- Pokémon details (`OwnedPokemonDetails.tsx`): with the IVs and base stats, level and CP fill
  each other in (`combatPower`, `levelsForCp` in `src/lib/cp.ts`); a number the editor filled in
  is cleared when it can't be worked out any more, a typed one never is. When all four don't add
  up, `cpMismatch` shows a red note (a warning only: saving still works).
- Battle party types (`PARTY_TYPES` in `src/lib/battle.ts`): the 18 Pokémon types, Normal moved
  last (the owner's choice), then `GENERIC` (GraphQL enum `BattlePartyType`, page
  `/battle/generic`, Poké Ball badge `PartyTypeBadge`). Party pickers search every Pokémon; the
  "Only <type> type" checkbox narrows to the party's type (`pickerType`; none for Generic). Use `PokemonType` only for Pokémon themselves (search filters, types).
- Edit Party (`BattlePartyDialog.tsx`, main grid and type pages): each Pokémon's notes button
  (`PokemonNotesButton`, open count beside it) opens `PokemonNotesDialog`, that Pokémon's notes
  and Add Note (save-as-you-go, Exit only). Notes on a Pokémon added in the same edit (not in
  `savedIds`) are `PendingNotes` instead: kept in the editor by the Pokémon's id (given when it's
  picked) and created one by one right after the party saves; if one fails the dialog stays open
  and Save retries the rest. Members kept before notes existed get an id when the editor
  opens, saved quietly, as `PokemonDetailsDialog` does. Rows (`PartyRow`) drag by their grip,
  keyboard included, up and down only; the new order saves with the party's Save.
- Import Pokémon (Edit Party, `ImportFromParty` in `BattlePartyDialog.tsx`): copies Pokémon from
  another of the same account's parties (`importSources`: the other types with Pokémon). The
  owner ticks which to bring (`importChoices`: ones already in the party, by `ownedKey`, start
  unticked, and only as many as fit start ticked); copies keep tags and details under a new id
  (`copyForParty`), so notes stay on the original. The other party doesn't change, and nothing
  saves until Save. The dialog reads the parties from `BattlePartiesQuery`'s cache.
- Battle Parties page (`BattleParties.tsx`): three views, switched by the View buttons and
  remembered per device (localStorage `celadon.battleView`): Party Icons Large (default; each
  cell shows the party's six Pokémon with a 3px level-rank border and shiny/shadow/purified
  badges, so the table scrolls sideways), Party Icons Small (pictures on their level-rank color)
  and Compact (letter only). XXS and XXL aren't marked on the icons (the owner found it too
  cluttered): they're in the cell's hover text, the search and the type pages' cards. Icon sizes are fixed (`ICON_SIZES`: Large 38px, Small 24px) on
  every screen, side nav open or not; the table scrolls sideways when it doesn't fit. Phones
  show one account's parties as a list instead, with the same icon sizes.
  Every party icon's picture has a soft black drop shadow (`ICON_SHADOW`).
  The grid scrolls inside a box about a screen tall, so its header row and account column stay
  in place (sticky). Hovering a type badge or account name lights its whole column or row.
  The account column is one fixed width per view (`NAME_CELL_WIDTH`: Large 232px, Small 168px,
  Compact 216px with padding; the name opens the notes, so there's no note button beside it), so it doesn't change with the longest name or when the grip goes
  (search); names that don't fit end in "…", whole on hover. Its padding matches Medals and the
  Wishlist (`px-2 sm:px-3`).
- Battle party ranks (`src/lib/battle.ts`): S, A, B, C, D, best first; C, D and unrated count as
  needing work. Shown everywhere as `RatingLetter`: the letter in its rank color (D in the text
  color), bold with the 2px black outline, on an unfilled cell or chip. Ratings
  saved before the ranks (Strong, OK, Needs Work) read as not rated (`ratingOf`) until saved again.
- Battle type pages (`/battle/fire`, `BattleTypeView.tsx`): each account card (`AccountCardShell`)
  holds six Pokémon cards (`PokemonTile.tsx`, shared with the Outbox) of one fixed size on every
  screen (116×180px, `SLOT_SIZE`; 3 per row, 2 on phones narrower than 418px), so account cards are a fixed 370px (`ACCOUNT_CARD_REM`) and wrap; a
  group's box (6px padding, 8px gaps on these pages) is as wide as the cards in a row
  (`GroupedAccountList` with `cardRem`). A group of 4 is 1520px, so it fits in one row from a
  1823px-wide window with the side nav open; widening any card or padding raises that. Each card: a 64px picture on top with the Pokémon's
  type icons (white-ringed, to stand out on a background) in the picture's bottom-right corner
  (so the name gets the card's whole width), then a line each for name, level and CP, IV percent
  and IVs (no "·" between them, to save room), and each move with its type icon
  ("–" when missing). CP shows the saved value, or one worked out from level, IVs and base stats
  (`workedOutCp`). The game's shiny badge and the shadow or purified badge sit (20px, stacked) in
  the card's top-left corner (`STATUS_ICONS` in `src/lib/game-images.ts`), its XXS or XXL pill
  in the picture's bottom-left one; open notes on the Pokémon count in the top-right one.
  Level, percent and IVs are colored by rank (gold, purple, blue, orange, plain: rules in `src/lib/battle-rank.ts`), and
  the 3px card border takes the level's rank color (for the lowest rank or no level, a 1px line
  in the theme's border color instead).

## Outbox

- `/outbox` (`Outbox.tsx`, `OutboxDialog.tsx`) is the page that was Trade Fodder: what each alt
  will send to the main account. Only the UI was renamed: the model, the GraphQL API
  (`tradeFodder`, `addTradeFodder`…), the `TRADE` note tab and `positions.TRADE` keep the old
  name, and `src/app/trade/page.tsx` redirects `/trade` to `/outbox`.
- Two views, List and Cards (`ViewToggle.tsx`'s `useSavedView`, localStorage
  `celadon.outboxView`; Battle Parties uses the same hook). List is a row per account (emblem,
  name and count on the left, dragged by that part; a divider; its Pokémon wrapping on the right,
  then a dashed + card); on phones the account sits above its Pokémon. Cards is the battle type
  pages' card grid (`AccountCardShell`, `SLOT_GRID_FIXED` so every card is the same width).
- Both use `OutboxTile.tsx`: battle-slot width (116px) but only 80px tall, picture (background
  scene behind it) and name; shiny/purified icons top-left, X top-right, ×quantity bottom-right,
  a note icon bottom-left, and an XXS or XXL pill in the picture's bottom-left (above Bulk's
  "Lv N"). Other tags show in the tooltip and Edit. XXS and XXL (the game's sizes, `SIZE_FLAGS`,
  never both) are offered here and on Battle Parties, which share the pill (`SizePill` in
  `PokemonBadges.tsx`); the Wishlist refuses them. Clicking it opens Edit (quantity is changed
  there).
- Pokémon order inside an account: Sort Pokémon By (`PokemonSortBy`, `outboxComparator` and
  `OUTBOX_POKEMON_SORTS` in `src/lib/trade.ts`, saved per device as `celadon.outboxPokemonSort`,
  shared with Bulk): Your Order (the default), Pokédex Number, Name, Quantity, Date Added. The
  account dropdown is labelled Sort Accounts By here (`SortBy`'s `label`) so the two don't read
  alike. Your Order is `TradeFodder.position` (0, 1, 2…), set by `reorderTradeFodder(ids, bulk)`, whose ids
  can span accounts (each account's entries take the order they're listed in); entries without one (never dragged, or
  added since) come after, oldest first (`compareOutboxPosition`; the list queries return this
  order). Undo passes the removed entry's `position` to `addTradeFodder`; export lists entries in
  this order and import numbers them. Tiles drag within their account only (`OutboxPokemonList`
  in `OutboxTile.tsx`, its own `DndContext` inside the account's card, like battle slots): by the
  picture button, mouse after 4px, touch after a 200ms hold (no `touch-none`, so swipes over
  tiles still scroll), keyboard with Space only (Enter still opens Edit). A drag in Your Order sends only that
  account's ids; a drag while sorted another way sends every account's entries on the page (hidden
  accounts' too) in that sort, with the move, and switches to Your Order, like dragging accounts
  (`saveAll` in `Groups.tsx`), so no other account jumps back to an older order. Off while the search filters.
- Adding a Pokémon an entry already has (same tags and details) adds to its quantity and joins
  the notes (`joinTradeNotes` in `src/lib/trade.ts`, and the same rule in the `addTradeFodder`
  pipeline): the one that has a note, or both on separate lines, cut to 500. Editing an entry to
  match another combines them the same way.
- Accounts that are lucky friends with the main account get a gold border (`HIGHLIGHT_BORDER` in
  `AccountCardShell.tsx`: a ring, so cards keep their size) and a "Lucky friends with <main>"
  tooltip, in both views. The "Lucky with Main:" menu (shown only when there's a main account;
  the button says only that, and turns blue while Show Only filters) has two checked items: Highlight (that border, saved per
  device as `celadon.outboxLuckyMain`, on by default) and Show Only, a filter like the group
  filters (not saved, turns dragging off, hidden when the page is on one account; the main
  account itself isn't shown). Picking an item closes the menu. The
  Pokémon total counts only the accounts shown, so it follows these filters.
- One Search box replaces the old search, account and tag filters (see "Chip search" under
  Accounts). Here every chip widens the search (`matchesAny`): Ash + Lucky shows all of Ash's
  Pokémon and every lucky one. Text also matches each Pokémon's note.
- X (and Delete in Edit) removes the entry at once and shows an Undo bar for 8 seconds. Undo calls
  `addTradeFodder` with the saved Pokémon, quantity and note; the Pokémon keeps its own `id`, so
  notes on it (which deleting doesn't remove) show again.
- Undo waits for the delete's answer before adding back (`useUndoAfterRemove` in `UndoBar.tsx`,
  also used by Gyms): otherwise a late delete answer (the list without the item) replaced the
  list after Undo and the item vanished again. It was a flaky e2e failure; the Outbox and Gyms
  tests now delay that answer on purpose (`e2e/slow-operation.ts`) so they always cover it.
- Bulk page, `/outbox/bulk` (and `/outbox/bulk/<id>` from the side nav, `splitScopedPath`): the
  same `Outbox` component with `bulk`, for bulk Pokémon that show nowhere else. They're
  `TradeFodder` entries with `bulk: true` and a key starting `bulk|` (`fodderKey`), so the same
  Pokémon can be on both pages without merging and the old unique index still works;
  `tradeFodder` leaves them out, `bulkTradeFodder` lists them, `addTradeFodder(bulk: true)` adds
  one, and update/delete work by id. The Bulk documents alias `tradeFodder: bulkTradeFodder` so
  they type and update like the Outbox's (`DOCS` in `Outbox.tsx`). An Outbox / Bulk link pill
  above the heading switches pages (keeping the filter). The Bulk dialog has Level up front,
  beside Quantity (Details hides its own Level box, `hideLevel`, and is remounted when the level
  changes so a worked-out CP follows); entries at different levels stay apart (level is part of
  `ownedKey`). Show level (saved per device as `celadon.outboxBulkLevel`, on by default) puts
  "Lv N" on each tile. Account order, notes, view, sort and the bulk-accounts switch are shared
  with the Outbox.

## Wishlist

- `/wishlist` (`WishlistTracker.tsx`, `WishlistColumnsDialog.tsx`, `WishlistPages.tsx`,
  `WishlistColumnDrag.tsx`; client helpers in `src/client/wishlist-columns.ts`, shared rules in
  `src/lib/wishlist.ts`): what each account still needs. Columns are the owner's
  (`WishlistColumn`: an owned Pokémon with tags but no details, a count 1–10, a fractional
  position; unique per owner on `ownedKey`; optional `label` (own name, shown instead of the
  Pokémon's), `note` (on hover) and `tagIds`). Each account has `count` boxes per column, each
  `NEED`, `HAS`, `REPLACE` or `SKIP` (Not Needed); a click moves it on in that order.
- Boxes are stored per account and column (`WishlistMark.slots`) without the trailing `NEED`s,
  and the doc is deleted when nothing is left, so a missing doc or slot means Needs. Lowering a
  count trims the marks (Edit Columns asks first when an account has the last box marked); deleting a column or an account deletes its marks. The client ignores
  marks for columns it doesn't have and pads with `slotsOf`. Changing a column's Pokémon keeps
  its marks (refused if another column already has that Pokémon-with-tags).
- Defaults (Zacian, Zamazenta, Necrozma, Kyurem, Rayquaza, Kyogre, Groudon; base forms, one box
  each) are added the first time `me.wishlistColumns` is read, with upserts so two first loads
  can't duplicate them, then `User.wishlistSeeded` is set: deleting every column doesn't bring
  them back. If the Pokémon data is unavailable it waits for a later load. `sample.ts` has all
  seven, so dev:memory and the tests do too.
- Column tags (`WishlistTag`: name + color, unique name per owner, 50 max) are separate from note
  tags; managed in Edit Columns (the Settings tag editor, `TagEditor`, is shared). Deleting one
  takes it off columns and out of page filters. The search offers them as item chips (`t:<id>`).
- Pages (`WishlistPage`, 30 max, `/wishlist/pages/<id>`, side nav filter as
  `/wishlist/pages/<id>/<account or group id>` in `splitScopedPath`): a name, a filter of chips
  (`TAG` id, `FLAG` shiny/legendary…, `COLUMN` id, `TEXT` with , & brackets) where any part
  matching picks a column and no parts picks all (parts that all name deleted things pick none),
  and its own column `order` (ids; unplaced columns follow in the main order, `inPageOrder`).
  Matching is client-side (`pageShows`). Adding a column in Edit Columns while on a page adds a
  `COLUMN` part when the filter wouldn't pick it. Picked from the Page dropdown (New Page / Edit
  Page in it).
- Column order: `reorderWishlistColumns(ids, pageId)` sets the main order (positions rewritten,
  unlisted columns after) or a page's (`mergePageOrder`: listed first, then what it had placed).
  Sort Pokémon By (`celadon.wishlistColumnSort`, one for every page): Your Order, Pokédex Number,
  Name, Pokémon Needed, Box Count, each with a direction. Table columns drag by the whole header
  (no grip; a press and hold on touch, so a swipe still scrolls; `WishlistColumnDrag.tsx`: its own
  DndContext inside `<thead>`, a11y text and the overlay portalled to `<body>`, the table re-drawn
  in the live order while dragging); a drag in another sort saves the order shown and switches to
  Your Order; off while the search picks columns. Edit Columns lists the current page's columns
  in its order and drags them too. Column tags show only in Edit Columns, not in the table.
- Two views (localStorage `celadon.wishlistView`): List is a table like Battle Parties (sticky
  header row and account column, scrolls both ways inside a box that ends on screen via
  `useFitHeight`, Needed = Needs + Replace; the account column is the same fixed width as Medals,
  `TABLE_NAME_WIDTH`, names ending in "…", whole on hover); Cards lists only the
  Pokémon an account still needs, or all with "Show finished Pokémon too". Its own note tab and
  drag order (`WISHLIST`).
- Box looks differ by icon and outline, not only color: Needs an empty box, Has a check on brand
  green, Replace ⇄ on gold, Not Needed a dash with a dashed outline.
- Export/import carry column names, notes and column tags (by name, `wishlistTags` in the file);
  pages aren't exported.

## Medals

- `/medals` (`MedalsTracker.tsx`; catalog, tiers and parsing in `src/lib/medals.ts`): accounts as
  draggable rows (own order `MEDALS`), medals as fixed-width columns (`MEDAL_COLUMN_REM`) under a
  category header row, names centered and cut short (full name and description on hover);
  hovering a name lights its whole column. Phones get the same
  table, scrolling both ways in a box that ends on screen (`useFitHeight`, `TableBox.ts`, shared
  with Battle Parties).
- The account column is one fixed width (`TABLE_NAME_WIDTH` in `DraggableRows.tsx`, shared with
  the Wishlist: 216px with padding from `sm` up, 176px on phones; the name itself opens the notes), so it doesn't change with the
  longest name or when the grip goes (search); names that don't fit end in "…", whole on hover.
  Padding `px-2 sm:px-3`, as in Battle Parties.
- Speed with many accounts: each row's cells are one memoized `MedalCells`, an account's entries
  are a map built once per account object (`entryOf`), and the hovered column is lit by a
  `<style>` rule on `data-medal-col`, so hovering or opening a cell redraws nothing else. Past
  `MEDAL_EAGER_CELLS` (3,600) a row draws one placeholder cell (`ROW_PX` tall) until it scrolls
  within 800px of view. 300 accounts × 72 medals on dev: load 7.7 s → 2.1 s, hover 1.3 s → 0.1 s,
  opening a cell 1.5 s → 0.25 s.
- Views (localStorage `celadon.medalsView`): Compact shows the tier badge; Detailed (default) the
  badge, the count under it and a thin bar to the next tier. Platinum cells show only the badge
  unless Show Platinum details is on (Detailed only, off by default, `celadon.medalsPlatinumDetails`).
- A medal's name opens `CheckOffMedalDialog` (see Checking off many accounts), whose Edit Medal
  opens `MedalDialog` (built-in: targets only; one's own: everything, Delete). A
  cell opens `MedalProgressDialog`: rank buttons (None and the four tiers in their colors, the
  celadon gradient along each tier's bottom, a ring on the one chosen) and a count. Picking a rank
  empties the count and saves just the rank; typing a count picks the rank it reaches. Save and
  Exit; Exit, Escape and a click outside ask "Discard Changes?" (a nested dialog) only when
  something changed.
- An entry (`MedalProgress`) is a count, or a tier with no count (`progress` null, `tier` set;
  `entryTier` in `src/lib/medals.ts`). `setMedalProgress` takes either; a count above 0 wins and
  clears the tier, and neither deletes the entry. Cells with no count show only the badge.
- The last column, pinned on the right (`sticky right-0`, its line drawn by `RIGHT_COLUMN_DIVIDER`
  / `RIGHT_CORNER_DIVIDER` in `TableBox.ts`), is each account's count of medals at Platinum out of
  all medals (not just those shown); `platinumCount` caches it per account object and medal list,
  and the Platinum Medals sort uses the same count. From `sm` up only (4rem wide): phones have no
  room beside the account column, so the name cell shows the count as "(19)" after the name
  (the name truncates first).
- **Legacy 50** (`LEGACY_MEDAL_KEY`, category `LEGACY`, the last column before Platinum): a
  one-rank medal the game gave in 2025 with the trainer's level on it, 41 to 50. Stored as an
  ordinary entry whose count is that level (`legacyEntry`, also checked by `setMedalProgress` and
  the import; a tier alone is refused); its targets are all 41, so any level is Platinum and it
  counts in the Platinum column and Not Platinum Yet. There's no game file of it: its ten
  pictures (`public/medals/legacy-50-41.png` … `-50.png`, 160px, shown by `LegacyMedal` in
  `MedalBadges.tsx`) are drawn by `npm run images:legacy-50` (`scripts/legacy-50-medals.mts`) from
  measurements of the owner's screenshots of 44 and 50: gold rim, teal band (red for 50) around a
  white centre with the level in the band's colour, and "2025" curved along the band (not on 50,
  as in the game). "2025" and the 50 are centred by their ink (41–49 by Arial's own spacing,
  the owner's choice), so re-run the script (it uses Arial in Playwright's Chromium) rather than
  editing the PNGs. Show Rank As: Text uses
  `LegacyChip` (white number on `legacyColors`, 4.5:1, tested). Its cell dialog is
  Don't Have plus 41–50 (`LegacyEditor`); its check-off dialog asks for a level and has no Edit
  Medal (no targets), and `saveMedal` refuses it.
- Not Platinum Yet hides medals every shown account has finished; the chip search picks
  accounts (account chips) and medals (medal and text chips).
- Pictures: built-in medals show the game's medal art for their rank (`MedalPicture` in
  `MedalBadges.tsx`, URL from `medalImage` in `src/lib/game-images.ts`) in cells and on the
  dialog's rank buttons. Files are in Cloudinary's `Pokemon-Go-Assets/medals` as
  `<name>-<bronze|silver|gold|platinum|none>.png` (from the Fandom wiki's Medal assets; its
  "shadow" files are `none`), uploaded with "Unique filename" off. `MEDAL_IMAGE_NAMES` maps each
  key to its name (Depot Agent is `rail-staff`, the game's own name; Tiny/Jumbo Pokémon Collector
  are `small`/`large`, Pokémon Ranger `researcher`, Showcase Star `contest`). A medal with no picture (one's
  own) or a picture that fails to load shows the text badge in cells and nothing on the buttons.
  Show Rank As (Image, the default, or Text; localStorage `celadon.medalsRankStyle`) switches the
  cells and the dialog's buttons to the colored text chips instead.

### Checking off many accounts

Clicking a column header, a medal here or a raid boss on the Rising Star Tracker, checks it off for
many accounts at once (`CheckOffDialog.tsx`; rules in `src/lib/check-off.ts`).

- The list is exactly the rows the page draws (`drag.runs`), so hidden bulk accounts, other groups
  and anything the search leaves out can't be changed. On a group's own page its bulk accounts are
  drawn, and so listed, whatever the bulk switch says (`usePageScope`).
- The **unselected** accounts are remembered, not the selected, so a new account starts selected:
  localStorage `celadon.checkOffUnselected.<page>`, one list per page for all its columns. Each
  click saves at once, even if the dialog is then cancelled. Select All and Select None touch only
  the listed accounts.
- Medals: `checkOffMedal` sets a tier (Platinum picked at first) or, for Legacy 50, a level. It only
  raises (`raisesMedal`, used by both the dialog and the server): accounts at or above it keep
  their count and dates. Raising one clears its lower count, as a cell's rank buttons do.
- Rising Star: `setRaidedForAccounts` returns only the accounts it changed. It only checks; there's
  no mass uncheck in the page, just Undo.
- Undo (`useCheckOffUndo`, 8 seconds): unchecks the changed accounts, or sends `checkOffMedal`'s
  `previous` back to `restoreMedalProgress`, which puts back each entry and both last-saved dates.
  Saving a cell takes the medals' bar away, since Undo could overwrite it.
- Both mutations take 1 to 1,000 ids through `ownedAccounts`: one that isn't the caller's is
  NOT_FOUND and nothing is saved.

## Gyms

- `/gyms` (`GymsTracker.tsx`, `GymDialog.tsx`; rules in `src/lib/gyms.ts`): where each account has
  a Pokémon in a gym. A `Gym` is an account's coordinates (6 decimals), an optional name (at most
  50 characters) and `addedAt`, the date and time the Pokémon went in (not in the future). One per
  account and coordinates (`gymKey`, unique index), at most `GYMS_MAX` (20, the game's limit) per
  account.
- Account cards like the Outbox's Cards view (own order `GYMS`, "Gym Order" and "Gym Count" in
  Sort By, Gyms notes). Each card lists its gyms oldest first, then an Add Gym button at the
  end: a copy button (copies only "lat, lng", `formatCoordinates`), the name, the coordinates and "Added
  Dec 1 3:00 PM (2:05:13)", days:hours:minutes in the gym (`formatTimeInGym`; the long form is the
  tooltip). The counter reads one page-wide clock that changes each minute and shows only in the
  browser (the server's time would differ). Pencil edits, × removes at once with Undo (the shared
  `UndoBar`, also the Outbox's), which adds it back as a new gym.
- A group box's label has a + (`groupActions` on `GroupedAccountList`, no other page uses it)
  that adds one gym to every account of that group shown on the page. `addGym` takes several
  accounts and skips those that already have it or are full (refused only if every one would be);
  the dialog names them first.
- The dialog's one box takes decimal coordinates ("43.6532, -79.3832", comma or spaces, ° allowed)
  or a full Google Maps link (`parseGymLocation`): the place pin `!3d…!4d…` first, then
  `q`/`query`/`ll`/`destination`/`center`, then a `/place/` or `/search/` segment, then the map
  centre `@lat,lng`. A `/maps/place/<Name>/` link fills an empty Gym Name. Short links
  (`maps.app.goo.gl`) have no coordinates; the owner chose not to have the server follow them, so
  they get a message instead. Copy From fills the box and name from a gym already on any account.
- The chip search offers each gym (by coordinates) as a Gym chip; text matches gym names and
  coordinates as well as accounts.

## Tools

Smaller pages that aren't used as often, in the **Tools** dropdown after the tabs (`TabNav.tsx`; on
phones, a section at the bottom of the tab dropdown).

- `src/lib/tools.ts` lists them. Adding one there puts it in the menu and on `/tools` (a
  placeholder list for now), and lets the side nav filter it at `<href>/<id>`
  (`splitScopedPath`). They aren't `NOTE_TABS`, so a tool has no notes and no drag order of its own.
- **Rising Star Tracker** (`/tools/risingstar`): which raid bosses each account has beaten.
  `RisingStarTracker.tsx` is the table (accounts against the bosses in raids now); filtered to one
  account it shows `RisingStarAccount.tsx` instead (current bosses as cards, everything ever
  raided, and Add Pokémon for older raids).
- **A boss** (`src/lib/raids.ts`) is a Pokémon id plus a kind (Normal, Shadow, Mega, Mega X, Mega Y,
  Primal), each its own checkbox: `GOLEM_ALOLA`, `ONIX|SHADOW`. `RaidedBoss` has one document per
  account and boss. The Medals tab's Rising Star number is shown beside the count and never
  changed: Bulbapedia words the medal as different species, so the two can differ.
- **Where the bosses come from** (`src/server/raids/`): pokemon-go-api's `GET /raids`, which reads
  LeekDuck.com (credited on the page, `RaidCredit`) and picks the rotation that's running. Same
  key and address as the Pokémon list (`src/server/pokemon/api.ts`). Kept in memory (10 minutes)
  and in `RaidBossCache` (until the next hour starts, because raids change on the hour). An older
  copy is served at once as `refreshing`, a newer one is fetched after the response, and the page
  asks again every 5 seconds for up to 2 minutes (`useRaidBosses`): the API can take a minute to
  wake. If it can't be reached, the older copy stays.
- **Time zone**: raids start at the same local time everywhere. There's one list for everyone, for
  `RAID_TIME_ZONE` (New York), so elsewhere a change shows a few hours early or late.
- **Matching** (`bosses.ts`): by the picture's name (`pm76.fALOLA` → `GOLEM_ALOLA`) and the
  "Shadow" in its name. A Pokémon the list doesn't have yet gets a key from the picture
  (`pm1025.fNEW`), never its plain form's; once the list has it, `currentKey` reads the old key as
  the new one. Pictures are Celadon's own: the plain Pokémon's while a costume's or Mega's isn't
  uploaded. Add Pokémon offers the Megas that are uploaded. `SAME_COSTUME` maps the costumes
  LeekDuck.com names another way than the game does (Wooloo's Holiday 2024 is Winter 2024).
- Without `POKEMON_API_KEY` outside production, a made-up rotation is used (`sample.ts`):
  `dev:memory`, Vitest, Playwright and CI. `dev:memory:pokemon` uses the real one.
- **Saving**: `setRaided` returns the boss, and the page adds it to (or takes it off) the cached
  list itself (`putRaided`), so checking a row quickly can't lose a check when answers arrive
  out of order. A boss's header checks it off for many accounts (Medals, Checking off many
  accounts).

## Help

- Every signed-in page and working dialog has a small "?" at the top right that opens "About
  <name>": what it's for and each control in detail. Confirms ("Delete X?", "Discard Changes?")
  have none.
- The text lives in `src/client/help/`, one file per area (`HelpTopic` constants, or functions
  where it depends on the page, such as `outboxHelp(bulk)`). `parts.tsx` has the building blocks
  (`HelpSection`, `HelpList`, `Ui` for a control's label, `InlineIcon`) and no "use client", so
  server pages can pass topics too; `shared.tsx` has the sections several pages share (Search,
  Sort By, Dragging, Bulk Accounts, group filters, side nav filter, Notes button) so they read
  the same everywhere.
- Pages wrap their heading block in `HeadingRow` (`Help.tsx`), or pass `help` to `PageTitle`;
  dialogs pass `help` to `Dialog`. Dialogs that turn into an in-place confirm pass it only while
  not confirming. The help dialog renders inside its parent's panel, so Escape or a click outside
  closes only the help and doesn't trip the parent's Discard Changes guard.
- The button is named "Help" (`aria-label`, `title`) and sits outside the `h1` and the dialog
  title, so page and dialog names don't change; "About Add Account" would also match e2e's
  substring lookups for "Add Account". Look up help dialogs with `exact: true`.
- Headings avoid the short words (a, the, and, to, by, of) the owner wants asked about.
  `src/client/help/help.test.ts` renders every topic; `e2e/help.spec.ts` opens each page's.
- When a page's or dialog's controls change, update its help.

## Pokémon data

pokemon-go-api (`https://pokemon-go-api.onrender.com`, Rails, REST only) needs an `X-API-Key`,
has no search or pagination and sleeps on Render's free tier (up to a minute to wake). It sends an
`ETag`, so it can say "nothing new" (304) without sending its list again. Only the server calls it (`POKEMON_API_KEY`, never in the browser).

- `src/server/pokemon/index.ts` keeps the list from `GET /pokemon?full=true` (~6 MB, the only way to
  get each form's own types; ~0.7 MB once parsed). No request waits for the API. The list comes from
  memory (1 hour) → MongoDB `PokemonCache` (the newest one, shared by every instance) → the snapshot
  in the deployment. Once the saved copy is an hour old, or there's none, the API is asked after the
  response (`runLater`: Next's `after()`, passed from `src/app/api/graphql/route.ts` through
  `createGraphQLServer` and the GraphQL context). It's sent the saved `etag`; when nothing changed,
  only `fetchedAt` is updated. If the API is down, the copy in use stays and it's asked again 10
  minutes later. `POKEMON_DATA_UNAVAILABLE` now only means production has no API key.
- **Snapshot** (`src/server/pokemon/snapshot.json`): `npm run data:pokemon-snapshot` makes it from the
  API (`POKEMON_API_KEY` in `.env.local`) or from a file with the API's answer. Run it with every
  `CACHE_ID` bump; `test/pokemon-snapshot.test.ts` fails until you do. An older one still works, since
  the saved list wins. When both are the same list (`hash`), the saved one isn't read from MongoDB.
- Without `POKEMON_API_KEY` outside production, a built-in sample list is used
  (`src/server/pokemon/sample.ts`): dev:memory, tests and CI never call the API.
- `parse.ts` turns the API's objects into `PokemonEntry` (`src/lib/pokemon.ts`: names like
  "Mr. Mime", form labels like "Alola" or Unown "?", search). The game numbers some costumes from
  `_01` even when there's only one (`WINTER_2026_01`); `idToName` leaves that number out. Type colors are in
  `src/lib/pokemon-types.ts` (contrast tested). Moves a form only gets by changing form
  (Behemoth Blade, Freeze Shock, Sunsteel Strike…) are only in the game data's `formChange`
  rules, so `formChangeMoves` adds them. Bump `CACHE_ID` (`index.ts`) when parsing changes,
  and remake the snapshot.
- GraphQL: `pokemonSearch(query, type, limit)`, `pokemon(id)`, `pokemonForms(species)`.
- `imageUrl`/`shinyImageUrl` build straight from the game icon file names (`icon`/`shinyIcon`,
  e.g. "pm890.icon.png") via `pokemonImage()` in `src/lib/game-images.ts`, which trims the empty
  space around the icon and fits it inside 96×96 without padding (so tall or wide images aren't
  square; `PokemonAvatar` sets its width and height in CSS so they still fit its square). This only works because the owner's Cloudinary
  "Pokemon" folder keeps those exact file names (uploaded, or kept, with "Unique filename" off);
  if Cloudinary ever adds its random suffix to one, run `npm run images:fix-names` (dry run first,
  then `-- --apply`; `scripts/cloudinary-strip-suffixes.mts`, needs `CLOUDINARY_API_KEY`/`SECRET`
  in `.env.local`) to strip it. Regular Kyurem and Genesect are uploaded as
  `pm646.fNORMAL.icon.png` / `pm649.fNORMAL…` while the game data says `pm646.icon.png`;
  `UPLOADED_AS` in `game-images.ts` maps them, and the shiny Zacian and Zamazenta
  (`pm888.s.icon.png` is only there as `pm888.fHERO.s.icon.png`); add any other such file there.
  Either field is null only when the game data has no file name. `PokemonAvatar`
  (`src/client/components/PokemonBadges.tsx`) falls back from the shiny icon to the normal one,
  then to the dex number if there's no URL or every image fails to load (most Pokémon aren't
  uploaded, so this is the common case).
- `PokemonPicker` is the shared search box; `/dev/pokemon` tries it (development only, 404 in
  production).
- Medals come from a curated list in `src/lib/medals.ts`, since the API doesn't serve them. Targets
  are from the Fandom wiki's Medals page. Unreleased medals that only exist in the game code
  (Scanner, Defense Battles Won, Route, Route Maker) are left out, though their pictures are uploaded.
- Special backgrounds: `src/lib/location-cards.ts` lists every location card ("lc_…") and
  special background ("sb_…") uploaded to Cloudinary's `Pokemon-Go-Assets/location-cards`, and
  `locationCardLabel` turns a file name into a display name (add odd words to `WORDS`, whole
  names it gets wrong to `LABELS`). A new version of a background replaces the old name in the
  list and goes in `REPLACED` (old → new): saved Pokémon show the new one, and `ownedPokemonSchema`
  saves them with it (`sb_GoFest2026_global` → `sb_gofest2026_global_2`). To find newly uploaded
  files, list the Cloudinary folder with the API keys in `.env.local` and compare with the list. The game
  data doesn't say which Pokémon can have which background, so the details editor's Background
  search box (`BackgroundPicker`) offers all of them. The Background tag follows the one picked
  (`setBackground`; the schema and the API's `background` field make sure). Pokémon tagged by hand
  before that have the tag alone, and only they show its toggle. The background is stored as the
  owned Pokémon's `locationCard`, and shown on its battle card behind the picture (the top band
  up to the name, filled edge to edge; 90 cards end in an empty transparent, white or black strip, which `SCENE_HEIGHT` and
  `locationCardUrl` crop off), with a soft white glow around the picture so it stands out from
  the scene.
- Costumes are forms the game data flags `isCostume` (`formSettings.forms`, e.g.
  `PIKACHU_POP_STAR`; 97 in the November 2026 game master, 67 of them Pikachu, plus Armored
  Mewtwo), parsed as entries with `costume: true`. Older costumes the game keeps apart from forms
  (Holiday 2016 Pikachu…) aren't in the game master: they're added from the uploaded pictures
  (below). Forms whose id ends in a year are costumes too, flag or not (`EVENT_FORM` in
  `parse.ts`): the game leaves Clone (`CHARIZARD_COPY_2019`, also Venusaur, Blastoise, Pikachu)
  and Psyduck's `SWIM_2025` unflagged.
  `searchPokemon` leaves costumes out; the details editor's and the Wishlist column form's
  **Costume** button (`CostumePicker` in `OwnedPokemonDetails.tsx`, query `pokemonCostumes(id)`,
  `costumeChoices` in `src/lib/pokemon.ts`) offers them for the form that wears them or another of
  its costumes (`wearerOf`). That's the form the costume's id starts with
  (`WOOPER_PALDEA_WINTER_2026_01`: Paldean Wooper) or, in a `formOnly` species, starts with the first
  letter of (`SINISTEA_A_HALLOWEEN_2026_01`: Antique); else the one with the costume's types when the
  plain form's differ (`CORSOLA_SPRING_2026`: Galarian); else the plain form. It shows the costume's picture and name, and opens Choose
  Costume (`CostumeChart`), a chart of every costume's picture (shiny when tagged Shiny) with a
  search box, scrolled to the one picked.
  Picking one closes it and switches the owned Pokémon's `pokemonId` to the costume form (nothing else is
  stored). `updateTradeFodder` allows that one change of Pokémon (`isCostumeSwap`).
- **Uploaded pictures.** `src/server/pokemon/uploaded-icons.ts` lists every file in the Cloudinary
  "Pokemon" folder; regenerate it with `npm run data:pokemon-icons` after uploading pictures
  (`scripts/pokemon-icons.mts`, read-only, needs the Cloudinary keys). `withPictures`
  (`src/server/pokemon/pictures.ts`) applies it whenever the list is loaded (saved copies keep the
  game data's own names, so no `CACHE_ID` bump is needed for new uploads):
  - a Pokémon without its own picture gets the nearest uploaded one (a form: its plain Pokémon's,
    else the first form's; a plain entry: its first form's), or null so the dex number shows at
    once instead of a failed load;
  - Mega (`fMEGA`, else `fMEGA_X`, else `fPRIMAL`) and Gigantamax (`fGIGANTAMAX`) pictures for the
    plain Pokémon (or the forms of a form-only one, Toxtricity), and female pictures (`.g2`);
    `PokemonAvatar`'s `owned` prop shows them for the Mega, Gigantamax and **Female** tags. Female
    is offered (`FlagToggles`) only for Pokémon with a female picture;
  - older costume pictures (`pm25.cHOLIDAY_2016.icon.png`, 205 of them) become costume entries
    (`PIKACHU_HOLIDAY_2016`, "Holiday 2016", the plain Pokémon's stats and moves), unless the game
    data has that costume. Ones combined with a form (`pm77.fGALARIAN.cGOFEST_2021…`) are left out.
- `formOnly` marks a plain entry the game only has in its forms (its game data lists no `_NORMAL`
  form: Vivillon, Unown, Giratina, Zacian, Scatterbug… 54 of them). Search leaves them out (pick
  the form); saved ones still show. `unlisted` does the same for forms players never see by that
  name: the "S" forms of Raikou, Entei, Suicune, Lugia, Ho-Oh, Latias and Latios (`RAIKOU_S`;
  Unown's S is a letter and stays). In December 2026, 86 species and forms (mostly Gen 8–9) had no
  picture uploaded at all. The uploads come from PokeMiners' `pogo_assets` on GitHub, which
  doesn't have those (JabLuszko's copy of it gets new pictures sooner).
- Move types aren't served either: `src/lib/move-types.ts` is generated from the pokemon-go-api
  repo's `data/gamemaster.json` (`npm run data:move-types`, expects the repo at
  `../pokemon-go-api`); re-run it when the game adds moves. Typed-in moves have no type. The
  details editor's move pickers (`MoveSelect` in `OwnedPokemonDetails.tsx`) are Headless UI
  listboxes, not native selects, so each move can show its type icon.
