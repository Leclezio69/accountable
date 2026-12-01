# Status

The MVP in `docs/spec.md` is built, following the eight phases of `docs/plan.md`, and `npm test` passes. What's left is the walk-through by a person in a real browser (success criterion 8), and checking Edge, Safari and Firefox by hand (RUN-3).

## Install (once)

1. Install [Node.js](https://nodejs.org) 24 or later, [uv](https://docs.astral.sh/uv/), and Google Chrome (the end-to-end tests use it).
2. In this folder, run:

   ```
   npm install
   ```

   This installs the frontend packages, then runs `uv sync` for the backend. No internet connection is needed after this.

## Run

```
npm run dev
```

Then open http://localhost:5173. The backend listens on 127.0.0.1:8000 and Vite on port 5173. Both ports must be free.

The first start creates `data/accountable.db` and fills it with sample data. Your changes are kept in that file between restarts. To use another file, set `ACCOUNTABLE_DB` to its path.

## Reset the sample data

```
npm run seed
```

This replaces every record with fresh sample data dated from today. It works while the app is running: refresh the browser afterwards.

## Test

```
npm test
```

This runs the frontend tests (type check and Vitest), then the backend tests (pytest), then the end-to-end tests (Playwright, in Chrome), and stops at the first failure. Each part can also be run alone with `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`.

The end-to-end tests start their own backend on port 8001 and frontend on port 5174, with their own database at `data/e2e.db`, so they never touch your data and can run while `npm run dev` is running.

## Done

- **Phase 1, set-up:** the npm workspace, the uv backend package, the Vite app, the shell with its sidebar, and one test in each layer.
- **Phase 2, backend rules and API:** every deal change goes through `backend/rules.py`, with the stage rules, ordering, expected revenue and late test. The API covers the four record types, moves, delete counts and timelines.
- **Phase 3, sample data and dashboard figures:** `backend/seed.py`, seeding on first start, `npm run seed`, and `GET /api/dashboard`.
- **Phase 4, frontend foundations:** formatting, dates, rules, the API wrapper, and the shared table, dialogs, badges and stat tile.
- **Phase 5, tables and record pages:** the three tables, their forms and delete confirmations, the record pages, timelines and the activity composer.
- **Phase 6, pipeline:** the board with drag and drop, instant totals, Add deal per column, and failed moves put back.
- **Phase 7, dashboard:** the open pipeline panel, stat tiles, revenue line chart, deals won bar chart, funnel, follow-ups and recent activity.
- **Phase 8, finish:** the smoke test covers every page, the labels, the name links and working offline.

## Not checked by the tests

- **Criterion 8:** a person's full walk-through of every section and action in a real browser.
- **RUN-3:** Edge, Safari and Firefox. The tests only run in Chrome.
- **Windows and Linux:** the commands avoid shell-specific syntax, but they have only been run on a Mac.
