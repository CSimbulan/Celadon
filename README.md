# Celadon

A dashboard for managing several Pokémon GO accounts: teams, levels, friend and referral codes,
raid passes and Max Particles, plus trackers for lucky friends, battle parties, the Pokémon
to send to your main (Outbox), Unown letters and medals, with per-account notes.

Built with Next.js (App Router), GraphQL, MongoDB and Tailwind CSS. Pokémon data comes from
[pokemon-go-api](https://github.com/CSimbulan/pokemon-go-api).

Live at [celadon.one](https://celadon.one) (Vercel + MongoDB Atlas); see `NOTES.md`, Production.

## Getting started

Requires Node 22.

```bash
npm install
npm run dev:memory   # http://localhost:3000 with a throwaway in-memory database
```

To use a real database, copy `.env.example` to `.env.local`, fill it in and run `npm run dev`.

## Checks

```bash
npm run lint
npm run typecheck
npm test            # unit and API tests (in-memory MongoDB)
npm run test:e2e    # Playwright; run `npx playwright install chromium` once first
```

If the computer slows down after a stopped run, `npm run stop` stops every dev server and test
run still running from this folder.
