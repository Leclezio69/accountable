# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes. Requirement IDs such as PIPE-4 point to the spec. Nothing in this plan adds to the spec, and where they disagree, the spec wins.

## 1. Files that change

Almost everything is new. The only existing files that change are `.gitignore` and `docs/STATUS.md`. `README.md` and `docs/mockups/` stay as they are.

### Root

| File | What it holds |
|---|---|
| `package.json` | npm workspace for `frontend/`, the scripts in spec 2.10, `concurrently` and `@playwright/test` |
| `package-lock.json` | Exact npm versions |
| `pyproject.toml` | Backend packages, the dev group (pytest, httpx), and pytest settings. `backend/` is built as an installable package with uv's own build backend (`uv_build`, with `module-name = "backend"` and `module-root = ""`). `uv sync` installs it in editable mode, so `import backend` works from any folder, not just the repo root |
| `uv.lock` | Exact Python versions |
| `.python-version` | `3.12` |
| `.gitignore` | Adds `data/` |
| `playwright.config.ts` | Uses the installed Chrome (`channel: 'chrome'`), runs one worker, and starts its own backend on port 8001 and frontend on port 5174, with the database at `data/e2e.db` |
| `shared/rule-cases.json` | Cases for the expected revenue total, the late test and the usual probability for each stage. pytest and Vitest both read this file, so the two sides can't drift apart |

**Scripts:**

- **`postinstall`** runs `uv sync`.
- **`dev`** uses `concurrently` to start:
  - uvicorn on `127.0.0.1:8000`, with reload
  - Vite on port 5173, with `strictPort`, so the address in `STATUS.md` is always right
- **`seed`** runs `uv run python -m backend.seed`.
- **`test`** runs `test:frontend`, then `test:backend`, then `test:e2e`, and stops at the first failure.

No script sets environment variables inline, so they work the same on Windows. Ports and the database path reach Vite and uvicorn through Playwright's `webServer.env`.

### Backend (`backend/`)

| File | What it holds |
|---|---|
| `__init__.py` | Package marker |
| `main.py` | The FastAPI app. It creates the schema and seeds a new database on start (DATA-1), includes each record type's router, and gives errors one JSON shape: 404, 409, and 422 with a message for each field |
| `settings.py` | The database path from `ACCOUNTABLE_DB` (default `data/accountable.db`), and `today()` as a FastAPI dependency that tests can override. Later, the Supabase settings go here too |
| `db.py` | The engine, with `PRAGMA foreign_keys = ON` and a busy timeout on every SQLite connection, and schema creation |
| `tables.py` | All four SQLAlchemy Core tables from spec 2.2, the check that exactly one of `contact_id` and `deal_id` is set, and the indexes. The schema is in one place, so every table is always registered and later migrations read one file |
| `rules.py` | The single deal-change module from spec 2.3: the stage rules (STG-1 to STG-7), ordering with `before_id`, putting a deal at the top of its column, the expected revenue total (DEAL-4), the late test (DEAL-3), and clearing the main contact when a contact changes organization (CON-6). `deals.py`, `contacts.py` and `seed.py` all use it |
| `organizations.py` | Organizations' router, request and response models, and queries: the list with its counts, the record page, the impact counts and the timeline route |
| `contacts.py` | The same for contacts. Email uses `EmailStr`. A change of organization goes through `rules.py` |
| `deals.py` | The same for deals, plus `move`. Every change goes through `rules.py` |
| `activities.py` | The same for activities, plus the three timeline queries (spec 2.2) that the other record modules call |
| `dashboard.py` | `GET /api/dashboard` and its figures (DASH-1 to DASH-7) |
| `seed.py` | `seed(connection, today)`, with the fixed lists of made-up names at the top. It deletes and refills every table in one transaction, so it works while the app is running (DATA-2). It runs as `python -m backend.seed` |
| `tests/` | The pytest files listed under Proof, and `conftest.py` with a temporary database for each test, a fixed today and small helpers for making records |

How the backend is laid out:

- **One record type, one module.** Its routes, request and response models, and queries sit together, so a change to deals is made in `deals.py`. If a module grows past about 400 lines, it becomes a folder.
- **No extra layers.** There are no service or repository layers, no generic base classes, and no dependency-injection set-up beyond FastAPI's own `Depends`.
- **Ready for Postgres.** Queries use SQLAlchemy Core only, with no SQLite-only functions, so the move to Supabase's Postgres changes the connection and not the queries. For example, the dashboard groups won deals by month in Python, not with SQLite's date functions. SQLite-only settings stay in `db.py`'s connection set-up.
- **Adding an area later.** A new area, such as invoices, adds its tables to `tables.py`, gets its own module, and is included in `main.py`. Group modules into a domain folder such as `crm/` only when a second domain actually arrives.

### Frontend (`frontend/`)

| File | What it holds |
|---|---|
| `package.json`, `index.html`, `tsconfig.json` | The Vite React TypeScript app |
| `vite.config.ts` | The port comes from `ACCOUNTABLE_WEB_PORT` (default 5173, strict). `/api` is proxied to `127.0.0.1:${ACCOUNTABLE_API_PORT}` (default 8000). It also holds the Vitest settings: jsdom, a setup file and a fixed US time zone |
| `src/main.tsx`, `src/App.tsx` | Font imports, the query client, the router with the routes in spec 2.5, and the Sonner toaster |
| `src/styles/` | `tokens.css` holds the tokens from spec 2.7 as CSS variables. `global.css` holds the type scale, the reset and the focus ring |
| `src/lib/api.ts` | The `fetch` wrapper. It turns a 422 into field errors, and a network failure into "Can't reach Accountable's server" (UI-4) |
| `src/lib/format.ts`, `src/lib/dates.ts` | Money, dates and date-times (UI-2). Date-only strings are read as local dates |
| `src/lib/rules.ts` | The expected revenue total, the late and overdue tests, and the follow-up groups |
| `src/lib/stages.ts` | The stages and statuses, with their names, colours and usual probabilities |
| `src/components/` | Shared UI that doesn't fetch or change records. Each component has a `.tsx` file and a `.module.css` file:<br>`AppShell`, `Sidebar`, `PageHeader`, `DataTable`, `RecordDialog`, `DeleteConfirm`, `Field`, `Badge` (stage, status, Late), `StatTile`, `NotFound` |
| `src/features/organizations/` | `OrganizationsPage`, `OrganizationPage`, `OrganizationForm`, and `queries.ts` with its TanStack Query hooks |
| `src/features/contacts/` | `ContactsPage`, `ContactPage`, `ContactForm`, `queries.ts` |
| `src/features/deals/` | `DealsPage`, `DealPage`, `DealForm`, `queries.ts` |
| `src/features/activities/` | `Timeline`, `ActivityComposer`, `ActivityForm`, `FollowUpList`, and `queries.ts`, which includes the instant Done ticks |
| `src/features/pipeline/` | `PipelinePage`, `Board`, `Column`, `DealCard`, `queries.ts` (the move, with its instant update), and `board.ts`, which holds the board's pure logic: totals, the 90-day filter, local moves and working out `before_id` |
| `src/features/dashboard/` | `DashboardPage`, `OpenPipelinePanel`, `RevenueChart`, `WonChart`, `FunnelChart`, `FollowUpsPanel`, `RecentActivityPanel`, `queries.ts` |
| `src/test/setup.ts` | Testing Library and jest-dom set-up |

How the frontend is laid out:

- **A file lives in the feature whose data it shows.** Features can import from each other. For example, the pipeline uses `DealForm` from `deals/`, and the record pages use `Timeline` from `activities/`.
- **`components/` only holds shared UI that doesn't fetch or change records**, such as the data table, dialogs and badges.
- **`lib/` holds logic with no UI.**
- **Adding an area later.** A new area, such as invoices, is one folder in `features/`, its routes in `App.tsx` and a link in the sidebar.
- **No extra layers.** There are no state-management layers beyond TanStack Query, and no wrappers around the libraries in spec 2.5.
| `*.test.ts(x)` | Unit tests next to the code they test, listed under Proof |

### End-to-end (`e2e/`)

- `fixtures.ts`:
  - a fixture that fails any test whose page logs a console error or throws
  - a helper that makes records through the API with unique names
  - a drag helper for dnd-kit
  - a helper that runs the seed against the e2e database
- The spec files listed under Proof.

### Docs

- `docs/STATUS.md`: how to install, run, reset and test, and what's done.

### Versions

These were checked against npm and PyPI on November 30, 2026, and the lockfiles pin them. Each major version is chosen to work with the others.

| Frontend | Version | Backend and tools | Version |
|---|---|---|---|
| react, react-dom, react-is | 19.3.1 | Python | 3.12 |
| react-router | 8.5.3 | fastapi | 0.165.0 |
| @tanstack/react-query | 5.108.4 | uvicorn | 0.55.0 |
| @tanstack/react-table | 9.3.1 | sqlalchemy | 2.1.9 |
| @dnd-kit/core, /sortable, /utilities | 6.3.1, 10.0.0, 3.2.2 | email-validator | 2.4.0 |
| recharts | 3.11.3 | pytest | 9.2.0 |
| @radix-ui/react-dialog, /react-alert-dialog | 1.3.1, 1.2.1 | httpx | 0.29.0 |
| sonner | 2.0.8 | @playwright/test | 1.65.1 |
| lucide-react | 1.84.0 | concurrently | 10.0.7 |
| @fontsource/instrument-sans, /instrument-serif, /jetbrains-mono | 5.3.0 | Node | 24 or later (26 here) |
| vite, @vitejs/plugin-react | 8.4.0, 6.3.0 | uv_build (build backend) | 0.13.10, as `>=0.13.10,<0.14` |
| typescript | 6.0.3 (see Risk 2) | | |
| vitest, jsdom | 5.1.2, 31.0.1 | | |
| @testing-library/react, /dom, /user-event, /jest-dom | 16.3.3, 10.4.2, 14.6.13, 8.0.0 | | |

## 2. Order of work

The backend comes first, because it owns the data and the rules. Then the frontend's shared pieces, then the screens that depend on them. Each phase writes its tests and ends with them passing.

Each phase ends with what it covers: requirement IDs from spec section 1, the concerns at the top of the spec, success criteria from `intent.md` and spec sections. Where a requirement has a server part and a screen part, both phases list it and say which part they cover.

### Phase 1: Set-up

1. Add the root files, `pyproject.toml` and the Vite app.
2. The app shell: the Midnight sidebar with its five links, empty pages at each route, and the fonts and tokens loaded.
3. The backend: `settings.py`, `db.py`, `tables.py`, and the FastAPI app creating the schema on start.
4. One test in each layer, to prove the wiring:
   - pytest: a new database gets the schema, with foreign keys switched on
   - Vitest: money formatting
   - Playwright: the app opens on the Dashboard, the sidebar marks it as current, and there are no console errors

**Done when:** `npm install` on a fresh clone installs everything, `npm run dev` shows the shell at http://localhost:5173, and `npm test` runs all three test runners and passes.

**Covers:**
- **Requirements:**
  - UI-1: the sidebar's order and current section, and opening on the Dashboard
  - RUN-1: the install and start commands
  - RUN-2: the server listens on 127.0.0.1 only, and the fonts are bundled
- **Concerns:** 7 (bundled fonts)
- **Success criteria:** 1, in part: install, start and land on the dashboard. The sample data comes in Phase 3.
- **Spec:** 2.1, 2.5 (libraries and routes), 2.7 (tokens), 2.10

### Phase 2: Backend rules and API

1. `rules.py`, with its tests written first. It's the most important module.
2. `activities.py`, with the timeline queries.
3. `organizations.py`, `contacts.py` and `deals.py`, each with its routes, models and queries, including `move`, `impact` and the timeline routes. Automatic entries return 409.
4. The rest of the backend tests in Proof, apart from the seed, start-up and dashboard tests.

**Done when:** `npm run test:backend` passes.

**Covers:**
- **Requirements, server side:**
  - STG-1 to STG-7
  - DEAL-1, DEAL-2, DEAL-3, DEAL-4 and DEAL-7
  - ORG-1, ORG-2 and ORG-5
  - CON-1, CON-2, CON-5 and CON-6
  - PIPE-3 and PIPE-5: ordering and the top of the column
  - ACT-1 to ACT-3
  - TBL-5: the impact counts
  - UI-3: saved before success is reported
  - UI-5: 404 for a missing record
  - RUN-4: one query per list
- **Concerns:** 2, 3, 4, 5 (furthest stage) and 8
- **Success criteria:** the rules behind 2, 4 and 5
- **Spec:** 2.2, 2.3, 2.4

### Phase 3: Sample data and the dashboard figures

1. `seed.py`, following spec 2.9, with a fixed random seed and `today` as a parameter. It writes deals through `rules.py`, so the stage-change entries and `furthest_stage` match.
2. First-start seeding in `main.py`, and `npm run seed`.
3. `dashboard.py`: `GET /api/dashboard` and its figures, with months grouped in Python.
4. The seed, start-up and dashboard tests.

**Done when:** `npm run seed` followed by `npm run dev` serves the sample data, and the backend tests pass.

**Covers:**
- **Requirements:**
  - DATA-1 and DATA-2
  - DASH-1 to DASH-7: the figures, worked out on the server
  - DASH-8: the figures are worked out again on every request
- **Concerns:** 5 (what the funnel counts)
- **Success criteria:**
  - 1: sample data on every screen
  - 2: the reset command, with late deals and overdue follow-ups whatever the day
  - 6: the figures match the data
- **Spec:** 2.9

### Phase 4: Frontend foundations

1. The `lib/` files, with their tests: `api.ts`, `format.ts`, `dates.ts`, `rules.ts` and `stages.ts`. The rules tests read `shared/rule-cases.json`.
2. The shared components: badges, stat tile, data table, record dialog, delete confirmation, field, not-found message and toasts.
3. Their Vitest tests, plus the token contrast test.

**Done when:** `npm run test:frontend` passes.

**Covers:**
- **Requirements:**
  - UI-2 and UI-4
  - DEAL-3 and DEAL-4, browser side
  - ACT-4: overdue, due today and upcoming
  - TBL-1, TBL-2 and TBL-6, in the shared data table
  - TBL-4 and TBL-5: the record dialog and the delete confirmation
  - A11Y-1 to A11Y-4: contrast of the tokens, labelled fields, focus in dialogs, and badges that carry their names
- **Concerns:** 6 (brand colours and contrast)
- **Success criteria:** 7, in part: US dates and amounts, and the accessibility basics
- **Spec:** 2.5 (shared pieces and shared logic), 2.7, 2.8

### Phase 5: Tables and record pages

1. The `organizations`, `contacts` and `deals` features, each with its `queries.ts` and its list page, using `DataTable`. The Contacts status filter lives in the page address.
2. The four forms in `RecordDialog`, showing field errors from 422s.
3. The delete confirmations, with counts from the impact endpoints.
4. The `activities` feature: `Timeline`, `ActivityComposer`, `ActivityForm` and `FollowUpList`.
5. The three record pages: header panel, linked records, timeline and composer.
   - The deal and contact pages log activities.
   - Follow-ups can be ticked done, and activities can be edited and deleted.
   - Automatic entries show no Edit or Delete.
6. The e2e tests for organizations, contacts, deals, activities, keyboard use and "not found".

**Done when:** those e2e tests pass.

**Covers:**
- **Requirements, screen side:**
  - TBL-1 to TBL-6
  - ORG-1 to ORG-4
  - CON-1 to CON-6
  - DEAL-1, DEAL-2, DEAL-5 and DEAL-6
  - DEAL-3: the Late badge in the table and on the deal's page
  - ACT-1 to ACT-4, on timelines
  - STG-7: no Edit or Delete on automatic entries
  - UI-3, UI-4 and UI-5
  - A11Y-2 and A11Y-3
- **Concerns:** 2 (the warning in the contact form), 3 and 4
- **Success criteria:** 2, 3 and 5
- **Spec:** 2.6 (lists and record pages)

### Phase 6: Pipeline

1. `board.ts` and its tests.
2. The board, following spec 2.6:
   - columns with tinted headers, Won and Lost limited to the last 90 days
   - cards that are value first, with the Late badge and probability meter
3. Drag and drop with dnd-kit:
   - a pointer sensor with a few pixels' activation distance, so a click opens the deal
   - `DragOverlay` for the lifted card, with sortable lists in each column
4. On drop:
   - update the board's own copy straight away, using the new stage's usual probability, and today's date for Won and Lost (see Risk 4)
   - send `POST /api/deals/{id}/move`, then refetch the deals
   - if the save fails, put the card back and show a toast
5. An Add deal button on each column, which opens `DealForm` at that stage.
6. The pipeline e2e tests.

**Done when:** the pipeline e2e tests pass.

**Covers:**
- **Requirements:**
  - PIPE-1 to PIPE-6
  - DEAL-3: the Late badge on cards
  - STG-1, STG-2 and STG-4, as seen through dragging
  - UI-4: a move that fails to save
- **Concerns:** 1 (Won and Lost show the last 90 days)
- **Success criteria:** 4
- **Spec:** 2.5 (the board's data, and drag versus click), 2.6 (Pipeline)

### Phase 7: Dashboard

1. The open pipeline panel and its split-by-stage bar, plus the two stat tiles.
2. The Recharts revenue line chart, the deals won bar chart and the funnel.
3. The follow-ups panel, grouped, with Done ticks, and the recent activity panel. Both lists scroll inside their panels.
4. The dashboard and reset e2e tests.

**Done when:** those e2e tests pass, and the dashboard looks like `docs/mockups/2-midnight-dashboard.png` with the sample data.

**Covers:**
- **Requirements, screen side:**
  - DASH-1 to DASH-8
  - ACT-4: Done from the dashboard
  - STG-3: stage changes in recent activity
- **Success criteria:**
  - 6
  - 7, in part: the line chart, bar chart and pipeline visual
- **Spec:** 2.6 (Dashboard)

### Phase 8: Finish

1. Extend the console-error smoke test to every page, including a record page of each kind.
2. Write `docs/STATUS.md`: install, run, reset and test, and what's done.
3. Delete `data/`, then run `npm install` and `npm test` from the start, and check that everything passes.
4. Check each screen by eye against the chosen mockup. The Test stage then compares them properly with Playwright.

**Covers:**
- **Requirements:**
  - UI-1 to UI-5, on every page, through the smoke test
  - RUN-1: install and run, written up in `STATUS.md`
  - RUN-3: tested in Chrome. Edge, Safari and Firefox are checked by hand (see Proof).
  - RUN-4: the full `npm test` from scratch
- **Success criteria:**
  - 1: the install is documented
  - 7: each screen checked by eye against the mockup
  - 8: handed over to you
- **Spec:** 2.10 (documentation), 2.11

Success criterion 8, a person's full walk-through in a real browser, comes after this plan and is yours to do.

## 3. Risks

1. **The Python and TypeScript rules could drift apart.**
   - The expected revenue total, the late test and the usual probabilities exist on both sides.
   - Both test suites read the same `shared/rule-cases.json`, including the rounding of halves, so a difference fails a test.
2. **TypeScript 7 is out, but the ESLint TypeScript plugin supports versions below 6.1.**
   - The course's next step adds ESLint.
   - Pinning TypeScript 6.0.3 avoids changing versions then.
3. **Library majors are newer than most examples online.**
   - React Router 8, TanStack Table 9, Vite 8, Vitest 5 and Recharts 3 all changed APIs from older versions.
   - Follow the installed package's types and that version's official docs, not memory or old examples.
4. **The board's instant totals need the new probability.**
   - PIPE-4 wants the column's expected revenue to change on drop, before the server answers. So the board's copy applies the usual probability for the stage, and today's date for Won and Lost.
   - Without the date, a deal with an old close date dragged into Won would drop out of the 90-day column.
   - The server's answer then replaces the board's copy. This is the one exception in spec 2.1, and the shared cases file keeps the probabilities in step.
5. **Drag and drop is the fiddliest part.**
   - dnd-kit needs extra handling for moving between sortable lists.
   - Playwright needs real pointer moves past the activation distance.
   - Follow dnd-kit's own multiple-containers pattern, and use one drag helper in `e2e/fixtures.ts` that moves the mouse in steps.
6. **Dates can slip by a day.**
   - `new Date('2026-11-29')` is read as UTC, so in the US it shows as the day before.
   - Date-only strings are read as local dates in one helper.
   - Vitest runs in a fixed US time zone, so a mistake fails a test.
   - Activity times are stored in UTC, and shown and entered in local time.
7. **Resetting while the app runs could clash over the database.**
   - The seed deletes and refills rows in one transaction instead of replacing the file.
   - Connections have a busy timeout, and a pytest runs the seed while another connection is open.
8. **Speed with 3,000 of each record (RUN-4).**
   - Lists are fetched in one query each, and searched, sorted and paged in the browser.
   - A pytest checks that the number of queries doesn't grow with the number of rows, and that each list answers well within a second.
9. **The email check rejects some reserved domains.**
   - I checked email-validator 2.4.0: it accepts `.example` addresses but rejects `.test` ones.
   - Sample data and test data use `.example` only.
10. **Tests could interfere with each other or with your data.**
    - E2E tests use `data/e2e.db` and ports 8001 and 5174. Before each run, the e2e backend reseeds its database.
    - Tests run one at a time, and each creates its own records with unique names, except the smoke and reset tests.
    - pytest uses a temporary database for each test.
11. **Charts could miss the mockup's look.**
    - Recharts' funnel may not place labels beside its steps the way the mockup does. If it can't, the labels go in HTML beside the chart, at the same row heights.
    - Charts get fixed heights, so they don't measure zero on first render.
12. **Only tested on a Mac in this change.**
    - The scripts avoid shell-specific syntax, and Python always runs through `uv run`.
    - Linux is checked when CI is added in the next part of the course. Windows isn't checked automatically.
13. **There are no database migrations.**
    - If the schema changes during the build, delete `data/accountable.db` and it's recreated with sample data.
    - Once someone uses the app every day, a schema change would need a migration to keep their data. Adding migrations later is straightforward: generate an initial migration from `tables.py`, then mark existing databases as up to date.
    - The move to Supabase is the natural time to add them.
14. **The move to Supabase's Postgres later.**
    - Code tied to SQLite would make that move bigger.
    - SQLite-only settings stay in `db.py`'s connection set-up.
    - Queries use SQLAlchemy Core with no SQLite-only functions. The dashboard groups months in Python.
    - The backend is an installed package, so it runs the same way on Render as it does here.

## 4. Proof

`npm test` runs every test below and fails if any fail.

### pytest (`backend/tests/`)

**`test_rules.py`**

These tests call the rules module directly.

- Changing stage sets the usual probability. A probability sent in the same save is used instead. A probability set by hand stays through edits that don't change the stage (STG-1).
- Moving into Won or Lost, including Won to Lost, sets the close date to today unless the same save sends one. Moving back to an open stage keeps the date (STG-2).
- Each change of stage writes one "Moved from X to Y" entry. A save that doesn't change the stage writes none (STG-3).
- Winning a deal makes its main contact a customer, with one "Became a customer" entry. This also happens when a deal is added as Won. It doesn't happen twice, and it does nothing for a deal with no main contact (STG-4).
- Reopening a won deal: the contact stays a customer, the stage's probability applies, the close date is kept, and the deal shows as late when that date is past (STG-5, Concern 8).
- `furthest_stage` only rises, and Lost doesn't count (STG-6).
- Ordering (PIPE-3, PIPE-5):
  - `before_id` puts the deal above that card, and `null` puts it at the bottom
  - the column is numbered again from 0
  - moving within a column works both up and down
  - a deal that's added, or moved to a new stage outside the board, goes to the top
  - an unknown `before_id` is rejected and changes nothing
- The expected revenue total and the late test, from `shared/rule-cases.json` (DEAL-3, DEAL-4).

**`test_organizations_api.py`**

- Add, read, edit and delete organizations.
- The name is required, with at most 200 characters, and errors come back as 422 with a message for each field.
- `https://` is added to a website that lacks it.
- The list's counts are correct: contacts, open deals and open value.
- A missing record returns 404 (ORG-1 to ORG-5, UI-5).

**`test_contacts_api.py`**

- Add, read, edit and delete contacts.
- The email format is checked. The status defaults to Lead, and the organization is optional.
- The list includes the organization's name.
- Changing a contact's organization clears them as main contact on deals at other organizations (CON-1, CON-6).

**`test_deals_api.py`**

- Add, read, edit and delete deals.
- Required fields are checked, the value must be a whole number of 0 or more, and the probability must be 0–100.
- A main contact from a different organization is rejected.
- The list includes names, expected revenue and the late flag.
- A `PATCH` that changes the stage fills in what it leaves out.
- `move` works as the rules tests describe (DEAL-1 to DEAL-7, spec 2.4).

**`test_activities_api.py`**

- An activity is logged on exactly one contact or deal, and the description is required.
- Follow-up dates are saved.
- An activity can be edited, including Done, and deleted.
- Changing or deleting an automatic entry returns 409 (ACT-1, ACT-3, STG-7).

**`test_deletes.py`**

- Deleting an organization removes its contacts, deals and their activities.
- Deleting a contact removes their activities, and their deals lose their main contact.
- Deleting a deal removes its activities.
- Each impact count matches what is actually deleted (TBL-5, ORG-5, CON-5, DEAL-7).

**`test_timelines.py`**

- A deal's timeline shows its own entries.
- A contact's timeline adds entries on deals where they're the main contact now, and those entries move when the main contact changes (Concern 3).
- An organization's timeline covers its contacts and deals.
- Entries are newest first, with ties broken by id. Each entry carries its contact or deal (ACT-2).

**`test_dashboard.py`**

These tests use a known set of records and a fixed today.

- Open pipeline value and count, and expected revenue.
- Won this month and last month.
- Overdue and due-today counts.
- Twelve months of revenue won and deals won, including empty months.
- Pipeline by stage.
- The funnel: counts by furthest stage, a lost deal counted up to the stage it reached, and each step's share.
- Only follow-ups that aren't done.
- The 15 newest entries, including stage changes.
- A deal won just before shows up (DASH-1 to DASH-8).

**`test_seed.py`**

These tests run the seed as if on several dates: Nov 29, 2026, Jan 1, 2027 and Feb 29, 2028.

- 15 organizations, 50 contacts, 40 deals and 100 activities.
- At least 8 industries, and every stage and status.
- 3 or 4 late deals, at least 4 overdue follow-ups and 2 due today.
- One deal won today, and every won deal's main contact is a customer.
- `furthest_stage` matches the stage-change entries.
- Only `.example` domains and 555-01xx phone numbers.
- The same date gives the same records every time.
- The seed works while another connection is open (DATA-1, DATA-2).

**`test_startup.py`**

- A missing database is created and filled with the sample data. An existing one is left alone.
- Changes are still there after the app is created again on the same file (UI-3).
- `ACCOUNTABLE_DB` is used.

**`test_performance.py`**

- With 3,000 of each record, every list and timeline uses the same number of queries as with 10 records, and answers in under a second (RUN-4).

### Vitest (`frontend/src/`)

- **`lib/format.test.ts`**
  - $12,500 and the short $50K form
  - Nov 29, 2026, and Nov 29, 2026, 2:30 PM
  - the long date in the accent line
  - date-only strings stay on the right day in a US time zone (UI-2)
- **`lib/rules.test.ts`**
  - the expected revenue total and the late test, from `shared/rule-cases.json`
  - overdue, due today and upcoming
  - the follow-up groups (Overdue, Today, Next 7 days, Later) at each boundary (DEAL-3, DEAL-4, ACT-4, DASH-6)
- **`styles/tokens.test.ts`**
  - every text token has at least 4.5:1 contrast on white and on the page background
  - the chart line and focus ring have at least 3:1 (A11Y-1)
- **`features/pipeline/board.test.ts`**
  - column and board totals
  - the 90-day limit for Won and Lost at its edges
  - a local move between and within columns, with the new probability and date
  - the `before_id` worked out for a drop at the top, middle and bottom (PIPE-1, PIPE-3, PIPE-4)
- **`components/DataTable.test.tsx`**
  - search matches part of a word, whatever the case, in the searchable columns only
  - "No matches for 'xyz'"
  - sorting goes ascending, then descending, with `aria-sort`
  - pages of 50 with a count such as "1–50 of 120" (TBL-1, TBL-2, TBL-6)
- **`components/DeleteConfirm.test.tsx`**
  - the message names the record and gives the counts
  - Cancel has focus first (TBL-5, spec 2.8)
- **`lib/api.test.ts`**
  - a 422 becomes field errors
  - another server error becomes a plain message
  - a network failure becomes "Can't reach Accountable's server" (UI-4)
- **`components/Badge.test.tsx`**
  - stage and status badges show their names
  - the Late badge shows the word Late and the clock icon, so colour is never the only signal (A11Y-4)
- **`features/deals/DealForm.test.tsx`**
  - picking a stage fills in its probability, which can then be changed
  - the close date defaults to 30 days ahead
  - changing the organization clears the main contact and offers only that organization's contacts
  - 422 errors show next to their fields (DEAL-1, STG-1, TBL-4)
- **`features/contacts/ContactForm.test.tsx`**
  - changing the organization warns how many deals will lose this contact as main contact (CON-6)

### Playwright (`e2e/`, in the installed Chrome)

Every test fails if the page logs a console error.

- **`smoke.spec.ts`**
  - the app opens on the Dashboard
  - each sidebar link opens its section and is marked as current
  - every page, including a record page of each kind, loads without console errors
  - a link to a missing record shows "not found" with a way back
  - in each of the three tables, a record's name is a link to its page (TBL-3)
  - on every page and in every form dialog, each field has a visible label and each button has a name a screen reader reads out (A11Y-2)
  - with every request outside localhost blocked, every page loads and the three fonts are in use (RUN-2, Concern 7)

  This covers UI-1, UI-5, TBL-3, A11Y-2 and RUN-2, and criteria 1 and 8.
- **`organizations.spec.ts`**
  - add, search, sort, edit and delete, with the confirmation's counts
  - search finds an organization by its industry and its website (ORG-2)
  - changes are still there after a reload
  - the organization's page shows its contacts, deals and one timeline
  - Add contact from that page has the organization already chosen (criteria 2 and 3, ORG-3, ORG-4)
- **`contacts.spec.ts`**
  - add a lead, a qualified contact and a customer
  - the table has the columns in CON-2, and search finds a contact by email, phone, job title and organization name (CON-2)
  - the status filter, with its counts, survives a reload and Back (CON-3)
  - the contact's page shows the email and phone as links, their organization, the deals where they're the main contact, and their timeline (CON-4)
  - edit, and delete with its message

  This covers CON-2, CON-3 and CON-4, and criteria 2 and 3.
- **`deals.spec.ts`**
  - add a deal and see its probability filled in
  - search finds a deal by its organization and its main contact (DEAL-2)
  - a late deal stands out in the table and on its page (DEAL-3)
  - change the stage from the edit form, which updates the probability in the list (DEAL-6)
  - a save that fails, held back by the test with a server error, keeps the form open with a plain message, and the table shows the deal as it was (UI-4)
  - delete

  This covers DEAL-2, DEAL-3, DEAL-6 and UI-4, and criterion 2.
- **`pipeline.spec.ts`**
  - **Between columns:**
    - drag a card to another column: its stage and probability change, and the Deals list shows both
    - the board's and the columns' totals change while the save is still held back by the test
  - **Within a column:** move a card up and down, reload, and the order is kept.
  - **Won and Lost:**
    - drag a deal to Won: its close date becomes today and its main contact becomes a customer
    - drag it back to an open stage
  - **Adding and clicking:**
    - Add deal in a column puts the new deal at the top, at that stage
    - a short click on a card opens the deal
  - **A failed save:** the card goes back and a message shows.

  This covers PIPE-1 to PIPE-6, UI-4 and criterion 4.
- **`activities.spec.ts`**
  - log an activity on a deal, and it appears newest first on the deal's timeline and its main contact's timeline
  - a follow-up appears on the dashboard, and is ticked done there and from a timeline, then unticked
  - edit and delete an activity
  - automatic entries have no Edit or Delete (criterion 5, ACT-1 to ACT-4, STG-7)
- **`dashboard.spec.ts`**
  - the open pipeline and expected revenue match the board's header
  - winning a deal raises Won this month and shows in recent activity
  - a new follow-up due today raises the count
  - the line chart, bar chart, stage bar and funnel are all drawn (criteria 6 and 7, DASH-8)
- **`keyboard.spec.ts`**
  - Tab reaches a row's Edit button with focus visible
  - Enter submits the form
  - Escape closes the dialog, and focus returns to the button that opened it (A11Y-3)
- **`reset.spec.ts`**
  - running the seed on the e2e database while the app runs brings back the sample data after a reload (DATA-2, criterion 2)

### Not covered by tests

These are checked by a person, or by a step in the plan rather than a test:

- **Criterion 7**, the look. Check each screen against the chosen mockup.
- **Criterion 8**, the walk-through. Use every section and action in a real browser.
- **RUN-1**, the install. Phase 8, step 3 runs `npm install` and `npm test` from a clean start. You then follow `STATUS.md` yourself, which is criterion 1.
- **RUN-2**, listening on the computer only. The smoke test proves the app works offline, but not which address the server listens on. That is the `--host 127.0.0.1` in the `dev` script, which the review checks.
- **RUN-3**, the other browsers. Open the dashboard, a table, a record page and the pipeline in Edge, Safari and Firefox. The tests only run in Chrome.

## 5. Traceability

This table lists every requirement ID in spec section 1. For each one, it gives the phases that deliver it and the tests in Proof that prove it.

It was built from the phases' Covers lists and the Proof section, not typed by hand. A check confirmed that every ID has at least one phase, and every ID has a test or a named check by hand. If a Covers list or Proof changes, update this table.

The table shows that a phase and a test name each requirement. It doesn't show that the test checks every part of it. That is checked when the tests are written, and in the review against `spec.md` and this plan. The clearest example is DASH-1 to DASH-7: the figures are fully tested on the server, but on screen, `dashboard.spec.ts` checks that the panels and charts are drawn and that some figures change. The rest of the screen side relies on the person's checks for criteria 6 and 7.

**Phases:** 1 Set-up, 2 Backend rules and API, 3 Sample data and dashboard figures, 4 Frontend foundations, 5 Tables and record pages, 6 Pipeline, 7 Dashboard, 8 Finish.

| Spec ID | Requirement | Phase(s) | Proved by |
|---|---|---|---|
| UI-1 | Sidebar and five sections | 1, 8 | smoke.spec |
| UI-2 | US dates and amounts | 4, 8 | format.test |
| UI-3 | Changes saved and kept | 2, 5, 8 | test_startup |
| UI-4 | Plain message when a save fails | 4, 5, 6, 8 | api.test, deals.spec, pipeline.spec |
| UI-5 | "Not found" for missing records | 2, 5, 8 | test_organizations_api, smoke.spec |
| TBL-1 | Search, sort, add, edit, delete | 4, 5 | DataTable.test |
| TBL-2 | Sorted by name, 50 rows a page | 4, 5 | DataTable.test |
| TBL-3 | Name links to the record | 5 | smoke.spec |
| TBL-4 | Add and Edit in a dialog | 4, 5 | DealForm.test |
| TBL-5 | Delete confirmation with counts | 2, 4, 5 | test_deletes, DeleteConfirm.test |
| TBL-6 | No-match and empty messages | 4, 5 | DataTable.test |
| ORG-1 | Organization fields | 2, 5 | test_organizations_api |
| ORG-2 | Organization columns and search | 2, 5 | test_organizations_api, organizations.spec |
| ORG-3 | Organization page | 5 | test_organizations_api, organizations.spec |
| ORG-4 | Organization page buttons | 5 | test_organizations_api, organizations.spec |
| ORG-5 | Deleting an organization | 2 | test_organizations_api, test_deletes |
| CON-1 | Contact fields | 2, 5 | test_contacts_api |
| CON-2 | Contact columns and search | 2, 5 | contacts.spec |
| CON-3 | Status filter | 5 | contacts.spec |
| CON-4 | Contact page | 5 | contacts.spec |
| CON-5 | Deleting a contact | 2, 5 | test_deletes |
| CON-6 | Changing a contact's organization | 2, 5 | test_contacts_api, ContactForm.test |
| DEAL-1 | Deal fields | 2, 5 | test_deals_api, DealForm.test |
| DEAL-2 | Deal columns and search | 2, 5 | test_deals_api, deals.spec |
| DEAL-3 | Late deals | 2, 4, 5, 6 | test_rules, test_deals_api, rules.test, deals.spec |
| DEAL-4 | Expected revenue rule | 2, 4 | test_rules, test_deals_api, rules.test |
| DEAL-5 | Deal page | 5 | test_deals_api |
| DEAL-6 | Stage from the edit form | 5 | test_deals_api, deals.spec |
| DEAL-7 | Deleting a deal | 2 | test_deals_api, test_deletes |
| STG-1 | Usual probability per stage | 2, 6 | test_rules, DealForm.test |
| STG-2 | Close date on Won or Lost | 2, 6 | test_rules |
| STG-3 | Stage-change entries | 2, 7 | test_rules |
| STG-4 | Winning makes a customer | 2, 6 | test_rules |
| STG-5 | Reopening a won deal | 2 | test_rules |
| STG-6 | Furthest stage | 2 | test_rules |
| STG-7 | Automatic entries locked | 2, 5 | test_activities_api, activities.spec |
| PIPE-1 | Six columns, Won and Lost 90 days | 6 | board.test, pipeline.spec |
| PIPE-2 | What a card shows | 6 | pipeline.spec |
| PIPE-3 | Drag between and within columns | 2, 6 | test_rules, board.test, pipeline.spec |
| PIPE-4 | Instant totals | 6 | board.test, pipeline.spec |
| PIPE-5 | Add deal per column | 2, 6 | test_rules, pipeline.spec |
| PIPE-6 | Failed move goes back | 6 | pipeline.spec |
| ACT-1 | Logging an activity | 2, 5 | test_activities_api, activities.spec |
| ACT-2 | Timeline entries | 2, 5 | test_timelines, activities.spec |
| ACT-3 | Edit and delete activities | 2, 5 | test_activities_api, activities.spec |
| ACT-4 | Follow-ups and Done | 4, 5, 7 | rules.test, activities.spec |
| DASH-1 | Figures at the top | 3, 7 | test_dashboard |
| DASH-2 | Revenue won line chart | 3, 7 | test_dashboard |
| DASH-3 | Deals won bar chart | 3, 7 | test_dashboard |
| DASH-4 | Pipeline by stage | 3, 7 | test_dashboard |
| DASH-5 | Sales funnel | 3, 7 | test_dashboard |
| DASH-6 | Follow-ups list | 3, 7 | test_dashboard, rules.test |
| DASH-7 | Recent activity | 3, 7 | test_dashboard |
| DASH-8 | Figures from saved data | 3, 7 | test_dashboard, dashboard.spec |
| DATA-1 | Sample data on first start | 3 | test_seed |
| DATA-2 | `npm run seed` | 3 | test_seed, reset.spec |
| RUN-1 | Install and start | 1, 8 | By hand: Phase 8 step 3, then the person follows STATUS.md |
| RUN-2 | Offline, on this computer only | 1 | smoke.spec (offline). The 127.0.0.1 address is checked in review |
| RUN-3 | Chrome, Edge, Safari, Firefox | 8 | By hand: the tests run in Chrome only |
| RUN-4 | Quick with 3,000 records | 2, 8 | test_performance |
| A11Y-1 | Contrast | 4 | tokens.test |
| A11Y-2 | Labels and names | 4, 5 | smoke.spec |
| A11Y-3 | Keyboard use | 4, 5 | keyboard.spec |
| A11Y-4 | Colour not the only signal | 4 | Badge.test |
