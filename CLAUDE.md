# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

Celadon: a dashboard for managing several Pokémon GO accounts (General, Lucky Chart, Battle
Party, Trade Fodder, Unown and Medal tabs, with per-account notes). Next.js 16 (App Router),
Tailwind CSS 4, GraphQL (Yoga + Pothos, served by Next at `/api/graphql`, no Express),
Apollo Client 4, MongoDB (Mongoose 9), Auth.js 5 (email + password and Google). Package manager
is **npm**. Repo: `CSimbulan/Celadon`, default branch `main`.

The stack follows Maple Flow (`C:\Users\Chris\GitHub\maple-flow`) and the
`nextjs-graphql-mongo-stack` skill: copy and adapt its tested code rather than writing from
memory. The build plan, phase by phase, is in the plan the owner approved (General tab and
notes first, then the Pokémon API proxy, then one tracker tab per PR).

## Commands

```bash
npm run dev            # next dev on :3000 using MONGODB_URI from .env.local (real database)
npm run dev:memory     # next dev against a throwaway in-memory MongoDB, dev login on, sample Pokémon; PORT=… to change port
npm run dev:memory:pokemon  # the same, but with the real pokemon-go-api (POKEMON_API_KEY in .env.local)
npm test               # Vitest: unit tests + API tests (in-memory MongoDB)
npm run test:e2e       # Playwright (desktop + phone); starts dev:memory on :3100
npm run lint           # ESLint (next + prettier config)
npm run typecheck      # tsc --noEmit
npm run format         # Prettier (printWidth 100)
npm run stop           # stop every dev server / test run still running from this folder
```

Use `npm run dev:memory` (never the real database) for experiments and browser checks. Only one
`next dev` can run per project folder, so stop the dev server before running Playwright.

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

## Layout

- `src/server/` is server-only; `src/server/graphql/` (coming) stays framework-free (no `next/*`).
- `src/lib/` is shared by client and server (constants such as `teams.ts`, pure helpers).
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
- Light / Dark / System is chosen per device in the account menu (`src/lib/theme.ts`,
  `src/client/theme.ts`, localStorage `celadon.theme`); **light is the default**, whatever the
  system setting. An inline script in the root layout sets `data-theme` on `<html>` before the
  first paint (Next's "preventing flash" guide); `globals.css` keys the dark tokens and Tailwind's
  `dark:` variant on it, so use `dark:` as usual.
- `next.config.ts` has `cacheComponents` off on purpose (matches Maple Flow).

## Sign-in (`src/server/auth/`, `src/app/auth-actions.ts`)

Ported from Maple Flow without GitHub, account linking or avatar choice. Auth.js 5 with JWT
sessions and no database adapter: the `jwt` callback calls `recordSignIn` (`accounts.ts`), which
upserts the user by email and stores `uid`, `sv` (session version) and `verified` in the token.
Pages call `requireUser(ownPath)` (`session.ts`), which redirects to `/signin?next=…`; only
same-site paths pass `safeReturnPath`. After sign-in people land on `HOME_PATH` (`/accounts`).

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
- Limits: 10 wrong passwords per email per 15 minutes (`SignInFailure`); 5 sign-ups and 5
  password emails per hour per IP (`hitLimit`, `RateLimit`; no limit locally without an IP).
- `[auth][error] CredentialsSignin` in the log after a wrong password is harmless noise.
- A session cookie can outlive its user (another database locally, a deleted account) for up to
  five minutes. Pages that send signed-in people away (`/`, Sign In, Create Account) use
  `signedInUserId()`, which checks the user exists; plain `auth()` there bounced back and forth
  with `requireUser`. A cookie made with a different `AUTH_SECRET` (dev:memory makes its own) is
  ignored with one short log line (`src/server/auth/log.ts`).
- The account menu's Sign Out calls the server action directly: a `<form>` inside a Headless UI
  menu item is unmounted before it submits.
- `/privacy` and `/terms` describe what's really stored; update them (and `UPDATED`) when that
  changes.

## GraphQL and the General tab

- `src/server/graphql/schema.ts` is the whole API. It builds a **fresh Pothos builder inside
  `buildSchema()`** (a module-level one breaks on hot reload). Everything belongs to one user:
  resolvers start from `requireUserId`, and anything not theirs is `NOT_FOUND`, never
  `FORBIDDEN`. Validation is Zod from `src/lib/accounts.ts` / `notes.ts`, shared with the client.
- Mutations that change a list return its parent (`createAccount`/`moveAccount`/`deleteAccount`
  return the `User` with `accounts`; note mutations return `NoteChangePayload { account, me }`), so
  Apollo updates itself. Lists use `merge: false` in `src/client/apollo/client.ts`.
- Operations live in `src/client/operations.ts`; run `npm run codegen` after changing them or the
  schema. `schema.graphql` and `src/gql/` are generated and committed (CI checks they're current).
- Account order: fractional `position` keys (`src/lib/position.ts`, from Maple Flow); `moveAccount`
  takes neighbour ids. Column sorts are `src/lib/account-sort.ts`, remembered per device in
  localStorage (`celadon.accountSort`). Rows drag only by their grip, and only in Your Order.
- Cells edit in place (`EditableCell`): Enter or leaving saves, Escape cancels, an invalid value
  stays open with its error shown inside the cell (a floating one was clipped by the table's
  sideways scroll).
- Deleting an account must delete everything that belongs to it (notes, lucky pairs; tracker
  data later): see `deleteAccount`.
- Lucky Chart (`/lucky`, `LuckyChart.tsx`): a `LuckyPair` document exists only while two accounts
  are lucky friends, unique per owner by `pairKey` ("<id>:<id>", sorted). Don't put a unique index
  on the `accountIds` array: that would allow only one lucky friend per account. Wider screens
  show a grid, phones one account's list; both use the same "Ash and Misty" toggle buttons.

## Pokémon data

pokemon-go-api (`https://pokemon-go-api.onrender.com`, Rails, REST only) needs an `X-API-Key`,
has no search or pagination, sends no cache headers and sleeps on Render's free tier (up to a
minute to wake). Only the server calls it (`POKEMON_API_KEY`, never in the browser).

- `src/server/pokemon/index.ts` loads `GET /pokemon?full=true` (~5 MB, the only way to get each
  form's own types) at most once a day: memory (1 hour) → MongoDB `PokemonCache` (1 day, shared
  by every instance) → the API. If the API is down, an older saved copy is used; with nothing
  saved, GraphQL returns `POKEMON_DATA_UNAVAILABLE`.
- Without `POKEMON_API_KEY` outside production, a built-in sample list is used
  (`src/server/pokemon/sample.ts`): dev:memory, tests and CI never call the API.
- `parse.ts` turns the API's objects into `PokemonEntry` (`src/lib/pokemon.ts`: names like
  "Mr. Mime", form labels like "Alola" or Unown "?", search). Type colors are in
  `src/lib/pokemon-types.ts` (contrast tested).
- GraphQL: `pokemonSearch(query, type, limit)`, `pokemon(id)`, `pokemonForms(species)`.
- `imageUrl`/`shinyImageUrl` build straight from the game icon file names (`icon`/`shinyIcon`,
  e.g. "pm890.icon.png") via `pokemonImage()` in `src/lib/game-images.ts`, which trims the empty
  space around the icon and fits it into a square. This only works because the owner's Cloudinary
  "Pokemon" folder keeps those exact file names (uploaded, or kept, with "Unique filename" off);
  if Cloudinary ever adds its random suffix to one, run `npm run images:fix-names` (dry run first,
  then `-- --apply`; `scripts/cloudinary-strip-suffixes.mts`, needs `CLOUDINARY_API_KEY`/`SECRET`
  in `.env.local`) to strip it. Either field is null only when the game data has no file name;
  `PokemonAvatar` (`src/client/components/PokemonBadges.tsx`) shows the dex number if there's no
  URL or the image fails to load (most Pokémon aren't uploaded, so this is the common case).
- `PokemonPicker` is the shared search box; `/dev/pokemon` tries it (development only, 404 in
  production).
- Medals come from a curated list in `src/lib/medals.ts`, since the API doesn't serve them.

## UI conventions

- Title Case for buttons, menu items, headings, dialog titles, form labels and tooltips; sentences,
  placeholders and small toggles stay in sentence case. Ask the owner about short words (a, the,
  and, to, by, of…).
- No "…" at the end of buttons or menu items.
- Dialog buttons: save/create solid blue, cancel/exit blue outlined, destructive confirm red and
  labelled just "Delete". Dialogs that save as you go have only an Exit button.
- Text on colored backgrounds keeps ≥4.5:1 contrast (`src/lib/contrast.ts`, tested). Every page
  works at phone width (the e2e suite runs a phone project).

## Repository workflow

- Commit on a short-lived branch and **always open a PR before merging into `main`**. No Claude or
  AI attribution in commits or PR descriptions.
- CI (`.github/workflows/ci.yml`): Lint & types, Unit & API tests, Build, E2E, and **CI passed**,
  which sums them up. Run the same commands locally before pushing.
- `.gitattributes` forces LF line endings.
