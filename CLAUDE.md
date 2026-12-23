# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

Celadon: a dashboard for managing several Pokémon GO accounts (Home, where open notes are grouped
by due date, priority and tag; Accounts (once General), Lucky Chart, Battle
Party, Outbox (stored as Trade Fodder, with a Bulk page), Unown, Medal and Gyms tabs, a Tools menu
for smaller pages (the Rising Star Tracker), with per-account notes
that carry the owner's own tags and a due date, and a Send Feedback page that emails the owner).
Next.js 16 (App Router),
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
npm run clean          # delete Next's .next cache (stop everything first); fixes slow or looping dev pages
```

- Use `npm run dev:memory` (never the real database) for experiments and browser checks. Only one
  `next dev` can run per project folder, so stop the dev server before running Playwright.
- Add each new page and e2e test file to `e2e/warm-up-pages.ts` (a unit test fails if a test file
  is missing).
- If pages hang on "Loading…", reload in a loop, or `next-server` grows to several GB, run
  `npm run clean` (dev:memory warns when `.next` passes 1 GB).

## Detailed notes

`NOTES.md` has the detail per area: production (celadon.one), dev servers and tests, theme colors, sign-in, accounts /
sorting / groups, battle parties, and Pokémon data. Read the section before changing that area.

## Layout

- `src/server/` is server-only; `src/server/graphql/` (coming) stays framework-free (no `next/*`).
- `src/lib/` is shared by client and server (constants such as `teams.ts`, pure helpers).
- `src/brand.ts` and the tokens in `src/app/globals.css` hold the nine themes (Celadon is the
  default; picked on Settings; `dark:` covers every dark theme). `src/brand.test.ts` tests
  contrast and that the two files match. Use the theme colors (`brand-text`, `muted`,
  `danger-text`, `bg-surface`…), never Tailwind's `text-red-700`, `bg-white` and the like, so
  every theme follows.

## Rules

- Sign-in: pages call `requireUser(ownPath)`; an email only joins accounts once it's proven; dev
  login (`AUTH_DEV_LOGIN`) never in production.
- `src/server/graphql/schema.ts` is the whole API. It builds a **fresh Pothos builder inside
  `buildSchema()`** (a module-level one breaks on hot reload). Everything belongs to one user:
  resolvers start from `requireUserId`, and anything not theirs is `NOT_FOUND`, never
  `FORBIDDEN`. Validation is Zod from `src/lib/accounts.ts` / `notes.ts`, shared with the client.
- Mutations that change a list return its parent (`createAccount`/`moveAccount`/`deleteAccount`
  return the `User` with `accounts`; note mutations return `NoteChangePayload { account, me }`), so
  Apollo updates itself. Lists use `merge: false` in `src/client/apollo/client.ts`.
- Operations live in `src/client/operations.ts`; run `npm run codegen` after changing them or the
  schema. `schema.graphql` and `src/gql/` are generated and committed (CI checks they're current).
- Deleting an account must delete everything that belongs to it (notes, lucky pairs; tracker
  data later): see `deleteAccount`.
- `/privacy` and `/terms` describe what's really stored; update them (and `UPDATED`) when that
  changes.

## UI conventions

- Title Case for buttons, menu items, headings, dialog titles, form labels and tooltips; sentences,
  placeholders and small toggles stay in sentence case. Ask the owner about short words (a, the,
  and, to, by, of…).
- No "…" at the end of buttons or menu items.
- Dialog buttons: save/create solid blue, cancel/exit blue outlined, destructive confirm red and
  labelled just "Delete". Dialogs that save as you go have only an Exit button.
- Icon-only buttons are round and fill with the highlight color on hover: use `iconButton` from
  `ui.tsx` (`headerButtonClass` on colored account headers) with a size.
- Text on colored backgrounds keeps ≥4.5:1 contrast (`src/lib/contrast.ts`, tested). Every page
  works at phone width (the e2e suite runs a phone project). The one exception is battle rank
  text (`rank-*` colors in `globals.css`): it's bold with a 2px black outline instead (`rank-text`,
  both themes).
- Pages use the full browser width (`AppShell` has no max width).
- Every signed-in page and working dialog has a "?" (`HelpButton`: `HeadingRow`, `PageTitle help`,
  `Dialog help`). When its controls change, update its help in `src/client/help/` (NOTES.md, Help).

## Repository workflow

- Commit on a short-lived branch and **always open a PR before merging into `main`**. No Claude or
  AI attribution in commits or PR descriptions.
- CI (`.github/workflows/ci.yml`): Lint & types, Unit & API tests, Build, E2E, and **CI passed**,
  which sums them up. Run the same commands locally before pushing.
- `.gitattributes` forces LF line endings.

## Task board (Maple Flow)

- Tasks are cards on the Maple Flow board **Celadon Dev**: To do → Doing → **Testing** → Done.
- Move a card to Doing when you start it. When its PR merges, move it to **Testing**, never to
  Done: the owner moves it to Done after trying it on the live site.
- The `maple-flow` connector reaches this board only in the main checkout. In a worktree (where it
  reaches only "MapleFlow Dev") use the helper with the same tool names, e.g.
  `node ~/.claude/maple-flow-celadon.js move_card '{"card":"<id>","list":"Testing"}'`
  (`get_board`, `get_card`, `search_cards`, `create_card`…). It never prints the token.
