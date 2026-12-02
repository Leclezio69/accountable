# Status

The MVP, from `docs/changes/mvp/intent.md`, is built, following the eight phases of `docs/changes/mvp/plan.md`, and `npm test` passes. What's left is the walk-through by a person in a real browser (success criterion 8), and checking Edge, Safari and Firefox by hand (RUN-3).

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

This runs the frontend tests (type check and Vitest), then the backend tests (pytest), then the end-to-end tests (Playwright, in Chrome), and stops at the first failure. A test left marked `.only` counts as a failure, so a forgotten one can't quietly skip the rest. Each part can also be run alone with `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`.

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
- **Mockup check (criterion 7):** the dashboard and pipeline were compared with `docs/mockups/2-midnight.html` in Playwright at 1440px wide, using the sample data as of the mockup's date. They match to within 2px. The page margins (32px) and the label size (12/16) follow the spec rather than the mockup. The sample data itself differs a little: it has 15 open follow-ups rather than 13, and logs the deal won today at 8:40 AM rather than 10:42 AM.
- **Review fixes (against `docs/REVIEW.md`):**
  - The deal edit form now sends a probability or close date typed in by hand, even when it matches the old value, so a change of stage doesn't replace it.
  - The activity composer's "When" now follows the clock until it's changed, and the server stamps the entry.
  - A failed background refresh, such as when the server has stopped, keeps the last data on screen instead of replacing the page with an error (UI-4), and a message says it may be out of date.
  - On the board, a move that fails while another is still saving puts back only its own card. The deals are fetched again only once no move is being saved, so a card being saved doesn't jump back.
  - Editing an activity sends its time only when it's changed, so the entry keeps its seconds and its place on the timeline. A cleared time shows an error next to the field.
  - The tables stay on their page after a save or delete, and go back to the first page only for a new search or status filter. If the page has no rows left, they show the last page.
  - Form and delete dialogs can't be closed while their save or delete is under way, so a failure is still shown.
  - A Done tick that fails to save undoes only itself, and puts the follow-up back in its place on the dashboard.

## Not checked by the tests

- **Criterion 8:** a person's full walk-through of every section and action in a real browser.
- **RUN-3:** Edge, Safari and Firefox. The tests only run in Chrome.
- **Windows and Linux:** the commands avoid shell-specific syntax, but they have only been run on a Mac.
