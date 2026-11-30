# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements (what the MVP does) and a design (how it's built and how it looks). The look follows the brand skill in `.claude/skills/brand/`. If this spec and `intent.md` disagree, `intent.md` wins until the spec is corrected.

## Concerns

These are the places where the intent leaves a gap or two of its rules pull against each other. All eight proposals were accepted on November 29, 2026, and the rest of the spec follows them.

1. **Won and Lost columns grow without limit.** After a year of use, the Won column could hold hundreds of cards. That makes the board slow and hard to read. *Agreed:* the board's Won and Lost columns show the deals closed in the last 90 days, and say so. Every deal is still in the Deals table, and those two columns' totals cover what they show.
2. **Changing a contact's organization.** A deal's main contact must work at the deal's organization, so moving a contact to another organization (or to none) breaks that rule for their deals. *Agreed:* they stop being the main contact on those deals, and the edit form says so, with the number of deals, before it saves.
3. **Which contact a deal's entries follow.** *Agreed:* a contact's timeline shows the entries on every deal where they are the main contact *now*, including stage changes. If a deal's main contact changes, its entries move to the new contact's timeline. The alternative is to fix the contact when an entry is logged, which needs an extra column and gives odd results after a correction.
4. **Entries Accountable writes itself.** These are stage changes and "Became a customer". *Agreed:* they can't be edited or deleted, so the timeline stays a true record. They're deleted along with their deal or contact.
5. **What the funnel counts.** "How much value reaches each stage" needs to know how far a lost deal got. *Agreed:* each deal stores the furthest stage it has reached. The funnel counts every deal, of all time, at each stage up to that one, with Won as the last step. A deal lost at Proposal therefore counts at New, Qualified and Proposal.
6. **Brand colours and contrast.** For small text, about 4.5:1 is needed. The brand's pairs fall short in three ways:
   - White text on Cerulean is 3.96:1, and white text on Raspberry is 3.62:1.
   - Sea Green, Marigold and Coral on white are 1.6 to 2.4:1, which is too light for text or thin lines.

   *Agreed:* use the brand colours as fills, behind Midnight text, and for chart areas and dots. Use slightly darker shades of the same hues for small coloured text, the Delete button, the Late badge and the chart line. The shades and their measured ratios are in section 2.7.
7. **Fonts without internet.** The brand takes its fonts from Google Fonts, but the app must work offline. *Agreed:* install the same three fonts from their Fontsource npm packages (`@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`). They're bundled with the app, so nothing is fetched at run time.
8. **Reopening a won deal.** The intent says it keeps its close date. *Agreed:* its probability goes back to the new stage's usual figure, and its main contact stays a customer. Since the close date is usually in the past, the deal shows as Late straight away. That's on purpose, and it prompts a new date.

## 1. Requirements

Each requirement has an ID so `plan.md` and the tests can point to it. "Today" means the computer's local date.

### 1.1 Every screen

- **UI-1** A sidebar links to the five sections in this order: Dashboard, Organizations, Contacts, Deals, Pipeline. The current section is marked. The app opens on the Dashboard.
- **UI-2** Dates read like Nov 29, 2026, and date-times like Nov 29, 2026, 2:30 PM. Amounts read like $12,500 (whole dollars), and chart axes use the short form $50K. The date fields in forms are the browser's own date inputs.
- **UI-3** Every change is saved before the screen reports success. It's still there after a refresh and after a restart.
- **UI-4** If a save fails, the screen says so in plain words and shows the data as it was before the change. If the server can't be reached, the message says so.
- **UI-5** A link to a record that doesn't exist shows a "not found" message with a way back to its list.

### 1.2 Tables (Organizations, Contacts, Deals)

- **TBL-1** Each table has the following:
  - a search box, which filters rows as you type, matching part of a word in the searchable columns, whatever the case
  - sortable column headings, where the first click sorts ascending, the next descending, and the heading shows which
  - an Add button
  - an Edit and a Delete button on each row
- **TBL-2** Each table starts sorted by name, A to Z. It shows 50 rows a page, with page controls and a count such as "1–50 of 2,341".
- **TBL-3** The record's name is a link to its page.
- **TBL-4** Add and Edit open a form in a dialog. Required fields are marked, and mistakes are shown next to the field. Saving closes the dialog and updates the table.
- **TBL-5** Delete opens a confirmation that names the record and lists what else will happen, with counts. Nothing changes until it's confirmed:
  - Organization: "This also deletes 4 contacts, 3 deals and 27 activities."
  - Contact: "This also deletes 6 activities. 2 deals will have no main contact."
  - Deal: "This also deletes 9 activities."
- **TBL-6** When search finds nothing, the table says "No matches for 'xyz'". An empty table offers to add the first record.

### 1.3 Organizations

- **ORG-1** Fields: name (required), website, industry and notes. The industry field suggests the industries already in use.
- **ORG-2** Columns: Name, Industry, Website, Contacts (count), Open deals (count) and Open value. Search covers name, industry and website.
- **ORG-3** The organization's page shows the following:
  - its details, with the website as a link
  - its contacts
  - its deals, with stage, value and close date
  - one timeline of everything logged on its contacts and deals, newest first
- **ORG-4** The page has Edit and Delete buttons. It also has Add contact and Add deal buttons, which open those forms with this organization already chosen.
- **ORG-5** Deleting an organization deletes its contacts, its deals and all of their activities.

### 1.4 Contacts

- **CON-1** Fields:
  - name (required)
  - email, checked for format when given
  - phone
  - job title
  - organization (optional, with "No organization" as a choice)
  - status: Lead, Qualified or Customer, Lead by default
- **CON-2** Columns: Name, Status, Job title, Organization, Email and Phone. Search covers name, email, phone, job title and organization.
- **CON-3** A status filter (All, Leads, Qualified, Customers) shows a count on each choice and works together with search. The chosen filter is kept in the page address, so Back and refresh keep it.
- **CON-4** The contact's page shows the following:
  - their details, with the email and phone as links
  - their organization
  - the deals where they're the main contact
  - their timeline: their own entries, and every entry on deals where they're the main contact, newest first
- **CON-5** Deleting a contact deletes their own activities. Their deals stay but have no main contact.
- **CON-6** Changing a contact's organization removes them as main contact on deals at any other organization. The form says how many deals before saving (Concern 2).

### 1.5 Deals

- **DEAL-1** Fields:
  - name (required)
  - organization (required)
  - main contact (optional): only contacts at the chosen organization are offered, and changing the organization clears it
  - stage, a drop-down list
  - value in US dollars (required, whole dollars, 0 or more)
  - probability of close (0–100%)
  - close date (required, 30 days from today by default)
- **DEAL-2** Columns: Name, Organization, Main contact, Stage, Value, Probability, Expected revenue and Close date. Search covers name, organization and main contact.
- **DEAL-3** A deal is **late** when it's in an open stage (New, Qualified, Proposal or Negotiation) and its close date is before today. A late deal shows a Late badge and its close date in the alert colour, in the table, on its page and on its pipeline card.
- **DEAL-4** Each deal's expected revenue is its value times its probability. A total of expected revenue is worked out as the sum of value × probability ÷ 100, rounded to the nearest dollar once, with halves going up. The same rule is used everywhere, so the board and the dashboard always agree.
- **DEAL-5** The deal's page shows the following:
  - its details, the expected revenue and any Late badge
  - links to its organization and main contact
  - its timeline, newest first
  - Edit and Delete buttons
- **DEAL-6** A deal's stage can be changed from its edit form, as well as by dragging on the board.
- **DEAL-7** Deleting a deal deletes its activities.

### 1.6 Stage rules

These rules apply however a deal's stage changes: by dragging, from the edit form, or through the API.

- **STG-1** Each stage's usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
  - When the stage changes, the probability becomes the new stage's figure, unless the same save sets a probability of its own.
  - A probability set by hand stays until the stage next changes.
  - In the edit form, picking a stage fills in its probability straight away, and it can then be changed.
- **STG-2** Moving into Won or Lost (including Won to Lost) sets the close date to today, unless the same save sets a date. The date can still be edited afterwards. Moving back to an open stage keeps the close date.
- **STG-3** Every change of stage adds an automatic entry to the deal's timeline, such as "Moved from Proposal to Negotiation". It also appears in the dashboard's recent activity.
- **STG-4** When a deal is won (moved to Won, or added as Won) and its main contact isn't already a customer, they become one. Their timeline gets an automatic entry: "Became a customer when *deal name* was won."
- **STG-5** Moving a deal back out of Won doesn't change its main contact's status (Concern 8).
- **STG-6** Each deal remembers the furthest stage it has reached, for the funnel (Concern 5). Lost doesn't count as a stage reached.
- **STG-7** Automatic entries can't be edited or deleted (Concern 4).

### 1.7 Pipeline

- **PIPE-1** The board has one column per stage, in order: New, Qualified, Proposal, Negotiation, Won and Lost. Won and Lost show the deals closed in the last 90 days and say so (Concern 1).
- **PIPE-2** A card shows:
  - the deal's name, which is a link to the deal
  - its organization, value, close date and probability
  - a Late badge when the deal is late
- **PIPE-3** Dragging a card to another column changes the deal's stage under the stage rules.
  - Dragging within a column changes its place.
  - A card can be dropped anywhere in a column, and stays exactly where it was dropped, including after a refresh.
  - A short click opens the deal, while a drag moves it.
- **PIPE-4** The board's header shows the total value and expected revenue of all open deals, with their count. Each column's header shows its count, total value and expected revenue. All of these figures update the moment a card is dropped, without waiting for the server.
- **PIPE-5** Each column has an Add deal button. It opens the deal form at that stage, and the new card goes at the top of the column. A deal added or moved to a new stage anywhere else also goes to the top of its column.
- **PIPE-6** If a move fails to save, the card goes back to where it was and the screen says so.

### 1.8 Activities and timelines

- **ACT-1** From a contact's or a deal's page, an activity can be logged. Its fields are:
  - type: Note, Call or Email
  - description (required)
  - when it happened, now by default and can be changed
  - an optional follow-up date

  The activity belongs to that contact or deal.
- **ACT-2** A timeline lists entries newest first. Each one shows:
  - its type, description and date-time
  - where it was logged, such as "on Website redesign" or "with Dana Ortiz", when that isn't the page you're on
  - its follow-up date and Done state, if it has one
- **ACT-3** On every timeline it appears in, an activity can be edited (type, description, when, follow-up date, done) or deleted. Delete asks first.
- **ACT-4** A follow-up can be marked done, and back to not done, from the dashboard or from any timeline it appears in. It is:
  - **overdue** when it's not done and its date is before today
  - **due today** when its date is today
  - **upcoming** when its date is after today

  The overdue ones show in the alert colour.

### 1.9 Dashboard

- **DASH-1** Figures at the top:
  - **Open pipeline:** the total value of open deals, with their count
  - **Expected revenue:** the open deals' expected revenue
  - **Won this month:** revenue won this calendar month, with the number of deals and last month's figure
  - **Follow-ups:** how many are overdue and how many are due today
- **DASH-2** A line chart of revenue won per month for the last 12 months, including this one. A deal counts in the month of its close date.
- **DASH-3** A bar chart of deals won per month over the same 12 months.
- **DASH-4** Pipeline by stage: for each open stage, its total value and its expected revenue, in the stage's colour.
- **DASH-5** A sales funnel from New to Won. It shows the value and number of deals that reached each step, and the share of the first step's value that reached each later one.
- **DASH-6** Follow-ups: every follow-up that isn't done, grouped as Overdue, Today, Next 7 days and Later.
  - Each one shows its description, the contact or deal it's on (as a link) and its date.
  - Each one has a Done checkbox. Ticking it takes the follow-up off the list.
  - The list scrolls inside its panel.
- **DASH-7** Recent activity: the 15 newest timeline entries of any kind, including stage changes, each linking to its contact or deal.
- **DASH-8** The figures come from the saved data each time the dashboard opens. A deal won or a follow-up added elsewhere shows up as soon as you return to the dashboard.

### 1.10 Sample data, running and speed

- **DATA-1** The first time the app starts with no database, it fills one with the sample data described in section 2.9.
- **DATA-2** `npm run seed` replaces all data with fresh sample data dated from today. It works whether or not the app is running, and a browser refresh then shows the new data.
- **RUN-1** The one-time install is documented: `npm install` after Node and uv are installed. After that, `npm run dev` starts everything and the app opens at http://localhost:5173. Both work the same on Mac, Linux and Windows.
- **RUN-2** It needs no internet connection once installed. The server only listens on the computer itself.
- **RUN-3** It works in the latest Chrome, Edge, Safari and Firefox.
- **RUN-4** With 3,000 of each kind of record, every page opens and every search or sort responds within a second on a typical laptop.

### 1.11 Accessibility basics

- **A11Y-1** Small text has a contrast of at least 4.5:1. Large text, icons, focus rings and chart marks have at least 3:1. The brand's fill colours in charts are the exception noted in Concern 6.
- **A11Y-2** Every form field has a visible label. Every icon button has a name that a screen reader reads out, such as "Edit Brightpath Logistics".
- **A11Y-3** Everything except dragging cards works from the keyboard:
  - Tab moves through controls in a sensible order, and focus is always visible.
  - Enter submits forms, and Escape closes dialogs.
  - When a dialog closes, focus returns to the button that opened it.
  - Sort headings are buttons, and they tell screen readers the sort direction.
- **A11Y-4** Colour is never the only signal. Late and overdue items also carry a word or icon, and stages and statuses carry their names.

## 2. Design

### 2.1 Architecture

```
Browser: React app (Vite dev server, localhost:5173)
   |  fetch /api/...  (Vite proxies /api to the backend)
FastAPI backend (127.0.0.1:8000)
   |  SQLAlchemy Core, no raw SQL
SQLite file: data/accountable.db  (git-ignored)
```

- **Server data.** The backend owns the data and the rules in 1.6. The frontend never works out a stage change's side effects itself. It shows what the server returns, apart from the board's instant totals in PIPE-4, which it works out from the deals it already holds.
- **Where things live.** Everything is in a single repo:
  - the npm scripts are at the root
  - the frontend is an npm workspace in `frontend/`
  - the backend is a Python package in `backend/`
  - `pyproject.toml` and `uv.lock` are at the root
- **Choosing the database file.** The path comes from the environment variable `ACCOUNTABLE_DB`, which defaults to `data/accountable.db`. The tests point it at a database of their own.

### 2.2 Data model

All four tables have an integer `id` primary key and `created_at` and `updated_at` timestamps, stored in UTC. Foreign keys are switched on for every SQLite connection (`PRAGMA foreign_keys = ON`), so the database itself does the deletes in TBL-5.

**organizations**

| Column | Type | Rules |
|---|---|---|
| name | text | required, 1–200 characters |
| website | text | optional, shown as a link, with `https://` added if missing |
| industry | text | optional |
| notes | text | optional |

**contacts**

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| email | text | optional, valid format |
| phone | text | optional |
| job_title | text | optional |
| organization_id | FK organizations | optional, deleted with the organization (ON DELETE CASCADE) |
| status | text | `lead`, `qualified` or `customer` |

**deals**

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| organization_id | FK organizations | required, deleted with the organization (CASCADE) |
| main_contact_id | FK contacts | optional, set to empty when the contact is deleted (ON DELETE SET NULL), and must work at the same organization |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value | integer | whole US dollars, 0 or more |
| probability | integer | 0–100 |
| close_date | date | required |
| position | integer | order within its stage column, top first |
| furthest_stage | text | furthest stage reached, from `new` to `won` |

**activities**

| Column | Type | Rules |
|---|---|---|
| type | text | `note`, `call` or `email`, or for automatic entries `stage_change` or `became_customer` |
| contact_id | FK contacts | deleted with the contact (CASCADE) |
| deal_id | FK deals | deleted with the deal (CASCADE) |
| description | text | required |
| occurred_at | datetime | when it happened, in UTC |
| follow_up_date | date | optional, never set on automatic entries |
| done | boolean | false by default |

A check makes sure exactly one of `contact_id` and `deal_id` is set.

**Indexes:**

- `contacts(organization_id)`
- `deals(organization_id)`
- `deals(main_contact_id)`
- `deals(stage, position)`
- `activities(contact_id)`
- `activities(deal_id)`
- `activities(follow_up_date, done)`

**Timelines** are worked out when they're read, newest first by `occurred_at` and then `id`:

- Deal: activities with that `deal_id`.
- Contact: activities with that `contact_id`, plus activities on deals whose `main_contact_id` is that contact.
- Organization: activities on its contacts and on its deals.

### 2.3 Where the rules live

All deal changes go through one backend module, which carries out 1.6 inside a single transaction. That way dragging, the edit form and the API can't drift apart. For a deal whose stage changes, it does the following:

1. Sets the probability (STG-1).
2. Sets the close date (STG-2).
3. Updates `furthest_stage` (STG-6).
4. Moves the deal to the top of its new column, or to its drop position.
5. Writes the `stage_change` entry.
6. Makes the main contact a customer, with a `became_customer` entry, when the deal is won (STG-4).

**Ordering.** A drag sends the deal's new stage and the id of the card it was dropped above, or none for the bottom of the column. The server numbers that column again from 0 in the new order. Columns hold tens of deals, so this is cheap, and it works even though the board leaves out older Won and Lost deals.

**Contact changes.** Changing a contact's organization (CON-6) clears `main_contact_id` on their deals at other organizations, in the same transaction.

### 2.4 API

The API is JSON under `/api`. Writes return the saved record. Validation errors return 422 with a message for each field, which the forms show next to the field. A missing record returns 404. Trying to change an automatic entry returns 409.

| Method and path | Purpose |
|---|---|
| `GET /api/organizations` | All organizations, with contact count, open deal count and open value |
| `POST /api/organizations` | Add |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PATCH /api/organizations/{id}` | Edit (partial) |
| `DELETE /api/organizations/{id}` | Delete, along with what's linked to it |
| `GET /api/organizations/{id}/impact` | Counts for the delete confirmation: contacts, deals, activities |
| `GET /api/organizations/{id}/timeline` | Its timeline |
| `GET/POST /api/contacts`, `GET/PATCH/DELETE /api/contacts/{id}` | The same for contacts. The list includes the organization's name. The page includes the contact's deals |
| `GET /api/contacts/{id}/impact` | Activities to delete, and deals that will lose their main contact |
| `GET /api/contacts/{id}/timeline` | Its timeline |
| `GET/POST /api/deals`, `GET/PATCH/DELETE /api/deals/{id}` | The same for deals. The list includes organization and contact names, expected revenue and whether the deal is late |
| `POST /api/deals/{id}/move` | Body `{ "stage": "negotiation", "before_id": 42 }` or `before_id: null`. Used by the board |
| `GET /api/deals/{id}/impact`, `GET /api/deals/{id}/timeline` | As above |
| `POST /api/activities` | Log: type, `contact_id` or `deal_id`, description, `occurred_at`, `follow_up_date` |
| `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Edit (including `done`) and delete. Returns 409 for automatic entries |
| `GET /api/dashboard` | Everything the dashboard shows (DASH-1 to DASH-7), worked out on the server |

- **Lists.** List endpoints return every row in one query each, using joins and aggregates. They never run one query per row. The frontend searches, sorts and pages them in memory, which is quick at a few thousand rows (RUN-4).
- **Timeline entries.** Each entry carries its contact or deal (id and name), so any timeline can show where it was logged.
- **Partial edits.** In a `PATCH /api/deals/{id}` that changes the stage, a probability or close date left out of the request is set by the rules. One that's sent is used as given.

### 2.5 Frontend

- **Libraries.** These are popular, well-supported libraries, used instead of custom code. Exact versions are chosen in `plan.md`.

  | Job | Library |
  |---|---|
  | Pages and addresses | React Router |
  | Fetching and caching server data, and instant updates for moves and Done ticks | TanStack Query |
  | Tables (headless, styled by us) | TanStack Table |
  | Pipeline drag and drop | dnd-kit |
  | Charts, including the funnel | Recharts |
  | Accessible dialogs and delete confirmations | Radix UI Dialog and Alert Dialog |
  | Short confirmations and error messages | Sonner |
  | Icons | Lucide |
  | Fonts | Fontsource |

- **Styling.** Plain CSS with the design tokens from 2.7 as CSS variables, and CSS Modules for each component. This needs no extra build tools.
- **Routes:**
  - `/`
  - `/organizations` and `/organizations/:id`
  - `/contacts` (with `?status=lead|qualified|customer`) and `/contacts/:id`
  - `/deals` and `/deals/:id`
  - `/pipeline`
- **Shared pieces.** Each of these has one implementation, used everywhere:
  - the data table, the record form dialog and the delete confirmation
  - the timeline and the activity composer
  - the stage and status badges
  - the money and date formatting
  - the stat tile
- **Shared logic.** Formatting, the late and overdue tests, and the totals and expected revenue rule (DEAL-4) live in small pure functions, each with unit tests.
- **The board's data.** The board reads the same deal list as the Deals table. It works out its own totals so they change the instant a card is dropped (PIPE-4), then saves the move. If the save fails, it undoes the move.
- **Drag versus click.** A drag starts only after the pointer moves a few pixels, so a click still opens the deal.

### 2.6 Screens

All screens are laid out for laptop and desktop screens, 1280px wide and up, and still work at 1024px. If the board doesn't fit, it scrolls sideways inside its own area. The sidebar is 240px wide, and the content area has up to 1360px of width with 32px around it.

**Sidebar**

- Midnight fill with Sea Mist text, and the brand name in white.
- The current section is a Sea Green pill with Midnight text. Hovered items get a faint Sea Mist wash.
- Inside the sidebar the focus ring is Sea Green, since Cerulean is too dark to see on Midnight.

**Dashboard**

The dashboard sits on a 12-column grid with 24px gaps.

1. Page title "Dashboard", with today's date as an accent line in Instrument Serif on the right, such as "Sunday, November 29, 2026".
2. First row:
   - **Open pipeline panel** (8 columns). It shows the open pipeline's value as the hero figure, with the count of open deals under it, and expected revenue beside it. Below them is one bar split into the four open stages, sized by value, with 2px gaps. Under the bar, four columns give each stage's name, count, value and expected revenue. This panel covers DASH-1's first two figures and DASH-4.
   - **Two stat tiles stacked** (4 columns): Won this month and Overdue follow-ups. Each has an icon mark on the right. When anything is overdue, the follow-ups tile's figure and mark turn to the alert colour.
3. Second row: revenue won as a line chart (8 columns), with a dot on every month and the latest month labelled at the line's end, and the sales funnel (4 columns).
   - The funnel is a stack of tapered steps, each as wide as its share of New's value, with the stage's name, value, count and share beside it. Won is Midnight.
4. Third row, three equal panels: deals won as a bar chart, follow-ups and recent activity.
   - Follow-ups and recent activity are as tall as the bar chart, and their lists scroll inside them.
   - The Overdue group's heading is in the alert colour, with a clock icon and its count.

**Organizations, Contacts and Deals lists**

- Page title, with a count and the Add button on the right.
- A panel holding the search box, then the table, then the page controls.
- Contacts adds the status filter as a segmented control beside the search box.
- Number columns are right-aligned in JetBrains Mono. Stages and statuses show as badges.

**Record pages**

1. A header panel with:
   - a link back to the list
   - the name and a badge (stage or status)
   - key facts: organization, value, probability, expected revenue and close date for a deal, and job title, organization, email and phone for a contact
   - Edit and Delete buttons
2. Below the header, two columns:
   - left (about 5/12): details and linked records, meaning contacts and deals for an organization, and deals for a contact
   - right (about 7/12): the timeline, with the activity composer at the top on contact and deal pages

**Pipeline**

1. Page title, with the open pipeline's total value, expected revenue and deal count on the right of the same row.
2. Six columns sitting on the page background. Each column header is a rounded block filled with the stage's tint, with Midnight text. Won is filled Midnight with Sea Mist text, and Lost is filled Sea Mist. Each header has:
   - the stage name, the count and an Add deal button on the top line
   - the total value in JetBrains Mono, large
   - the expected revenue under it

   Won and Lost add the caption "Closed in the last 90 days".
3. Cards are white, rounded, and have no outline. From top to bottom, each card shows:
   - the value in JetBrains Mono, with the Late badge on the right when the deal is late
   - the deal's name as a link, and its organization
   - the close date (in the alert colour when late), and the probability as a short meter in the stage's colour with the percentage beside it. Won and Lost cards use a grey meter.
4. A card being dragged lifts with a shadow, and a gap opens where it will land.

**Chosen mockup.** On November 29, 2026, mockup 2, Midnight (`docs/mockups/2-midnight.html`), was chosen from three. Its screenshots are `2-midnight-dashboard.png` and `2-midnight-pipeline.png` in the same folder. The sidebar, dashboard and pipeline descriptions above follow it.

Compared with the other two mockups, Midnight:

- has the only dark sidebar, which frames the white panels and makes the current section easy to spot
- leads the dashboard with the money in the open pipeline, shown large, with its split by stage in the same panel
- fills the pipeline's column headers with the stage colours, so each column can be told apart at a glance, and Won and Lost stand out as closed
- puts the value first on each card

The other two mockups stay in `docs/mockups/` for reference. Where a mockup and this spec disagree, this spec wins. Tables weren't in the mockups, so they follow 2.7 as written.

### 2.7 Visual design

**Colour tokens.** The ratios below are measured against white (`#FFFFFF`) and the page background (`#F0F4F5`).

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels, cards, dialogs |
| `--ink` | Midnight `#073B4C` | all text and icons (12.1:1 on white, 10.9:1 on page) |
| `--ink-muted` | `#4C727E` | secondary text, axis labels, placeholders (5.2:1 and 4.7:1) |
| `--divider` | `#E3EAEC` | lines between table rows and chart gridlines, never round a panel or along one edge of it |
| `--hover` | `#F5F8F9` | row and button hover |
| `--sea-green` | `#06D6A0` | primary button fill (Midnight text 6.4:1), New stage, Lead status, chart fills |
| `--sea-green-line` | `#04A57B` | the revenue line on the chart (3.2:1) |
| `--sea-green-text` | `#037C5D` | Sea Green text on light backgrounds (5.2:1) |
| `--marigold` | `#FFC145` | Qualified stage and status (Midnight text 7.5:1) |
| `--marigold-text` | `#8A6825` | Marigold text on light backgrounds (5.1:1) |
| `--coral` | `#F78C6B` | Proposal stage (Midnight text 5.1:1) |
| `--coral-text` | `#A15B46` | Coral text on light backgrounds (5.1:1) |
| `--cerulean` | `#118AB2` | Negotiation stage, focus ring (4.0:1, enough for a ring) |
| `--cerulean-text` | `#0F7799` | links and Cerulean text (5.1:1) |
| `--raspberry` | `#EF476F` | alert dots and chart marks |
| `--raspberry-text` | `#C43A5B` | Late badge and Delete button fills with white text, and overdue text (5.1:1) |
| `--sea-mist` | `#CDD8DB` | Lost stage fill (Midnight text 8.3:1), and text on Midnight |

The tints are 16% of the colour on white:

| Colour | Tint | Midnight text on it |
|---|---|---|
| Sea Green | `#D7F8F0` | 10.7:1 |
| Marigold | `#FFF5E1` | 11.2:1 |
| Coral | `#FEEDE7` | 10.6:1 |
| Cerulean | `#D9ECF3` | 9.9:1 |
| Raspberry | `#FCE2E8` | 9.9:1 |

**Stages and statuses.** The open stages follow the brand's order for things side by side. Midnight means closed and won. Raspberry is kept for things that need attention, so it never stands for a stage.

| | Colour | Badge |
|---|---|---|
| New | Sea Green | tint, Midnight text, dot |
| Qualified | Marigold | tint, Midnight text, dot |
| Proposal | Coral | tint, Midnight text, dot |
| Negotiation | Cerulean | tint, Midnight text, dot |
| Won | Midnight | Midnight fill, Sea Mist text |
| Lost | Sea Mist | Sea Mist fill, Midnight text |
| Lead / Qualified / Customer | Sea Green / Marigold / Midnight | the same badges as New / Qualified / Won |
| Late, overdue | Raspberry | `--raspberry-text` fill, white text, clock icon |

**Type.**

| Role | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28/36, 600 |
| Panel title | Instrument Sans | 16/24, 600 |
| Body and table text | Instrument Sans | 14/20, 400 |
| Labels and captions | Instrument Sans | 12/16, 500 |
| Accent line | Instrument Serif, italic | 20/28 |
| Open pipeline on the dashboard | JetBrains Mono | 52/60, 500 |
| Stat figures | JetBrains Mono | 30/40, 500 |
| Column totals on the board | JetBrains Mono | 20/28, 500 |
| Card values | JetBrains Mono | 16/22, 500 |
| Amounts, percentages, dates in tables | JetBrains Mono | 13/20, tabular figures |

**Shape and space.**

- Spacing is on a 4px scale. Panels have 24px padding and 24px gaps between them.
- Corners: panels 16px, cards and dialogs 12px, inputs and buttons 10px, badges fully rounded.
- Panels have no outline and no shadow. Only dragged cards, dialogs, menus and tooltips have a soft shadow.
- No one-edge borders, no line across the top of the page, and no gradients. Area charts use a flat tint.
- Icons are Lucide at 18px.

**Controls.**

- Primary button: Sea Green fill with Midnight text.
- Secondary button: page-background fill with Midnight text.
- Delete button: `--raspberry-text` fill with white text.
- Icon buttons have no fill until hovered.
- The focus ring is 2px Cerulean, with a 2px gap.

**Charts.**

- Gridlines are horizontal only, in `--divider`. Axis labels are 12px JetBrains Mono in `--ink-muted`.
- Values are labelled directly where there's room. Tooltips are white panels with a shadow.
- No legends where the colour is already named on the chart.

**Words.** Plain business English with short labels, such as "Add deal", "Log activity", "Mark done" and "Delete organization". No exclamation marks, and no jargon. Money always shows its $ sign.

### 2.8 Accessibility in practice

- Tables are real HTML tables. Each sort heading is a `<button>` inside its `<th>`, with `aria-sort` set.
- Forms use native inputs and drop-down lists (`<select>`), with `<label for>` on each. Errors are linked with `aria-describedby`.
- Dialogs come from Radix, which traps focus, closes on Escape and returns focus afterwards. In delete confirmations, Cancel has focus first.
- Each pipeline card's name is an ordinary link, so keyboard users open the deal and change its stage in the form (DEAL-6). Moving cards by keyboard isn't in the MVP.
- The Done checkboxes are labelled with the follow-up, such as "Mark done: Call Dana about the renewal".

### 2.9 Sample data

The seed runs in the backend. It uses a fixed random seed, so every reset produces the same records, dated from the day it runs. It takes "today" as a parameter so tests can run it as if on any date.

- **15 organizations** across at least 8 industries, such as Healthcare, Logistics, Retail, Financial services, Manufacturing, Education, Hospitality and Professional services.
  - The names are made up.
  - Websites use the reserved `.example` domain, such as `https://brightpath-logistics.example`, so none can belong to a real company.
- **50 contacts:** about 20 leads, 15 qualified and 15 customers, with about 5 leads not yet linked to an organization.
  - Emails use the same `.example` domains.
  - Phone numbers use the reserved 555-01xx range, such as (415) 555-0142.
  - Every main contact of a won deal is a customer.
- **40 deals at every stage,** worth $5,000 to $150,000 in steps of $500, roughly:

  | New | Qualified | Proposal | Negotiation | Won | Lost |
  |---|---|---|---|---|---|
  | 6 | 6 | 6 | 5 | 11 | 6 |

  - Won deals close across the past 12 months, so every chart has data, and one is won today, so "Won this month" is never empty.
  - Lost deals stopped at a range of stages.
  - Open deals close from 1 to 120 days ahead, except 3 or 4 whose close dates are 3 to 30 days past, so they're late.
  - Probabilities are the stage's usual figure, except two or three set by hand.
  - Each column has a set order.
- **100 activities** (notes, calls and emails) spread over the past 120 days, on both contacts and deals.
  - About 20 have follow-ups: at least 4 overdue, 2 due today, 5 in the next 7 days, some later, and a few done.
  - On top of these, there are automatic stage-change entries tracing each deal's path to its stage, and "Became a customer" entries for won deals. Their `furthest_stage` values match.

### 2.10 Commands and set-up

| Command | What it does |
|---|---|
| `npm install` | One-time install. Installs the root and `frontend/` packages, then runs `uv sync` for the backend |
| `npm run dev` | Starts the backend (uvicorn on 127.0.0.1:8000) and the frontend (Vite on localhost:5173) together, using `concurrently` |
| `npm run seed` | Resets the database to fresh sample data |
| `npm test` | Runs the Vitest, pytest and Playwright tests, and fails if any fail |

- **Running Python.** Python always runs through `uv run`.
- **Ignored files.** `data/`, `node_modules/`, `.venv/`, build output and test reports are git-ignored.
- **Documentation.** `docs/STATUS.md` explains how to install and run the app.

### 2.11 Testing approach

The full list of tests is the Proof section of `plan.md`. The layers are:

- **pytest (backend).** It covers the following:
  - the stage rules: probability, close date, entries, customer status, furthest stage and positions
  - what each delete removes, and the impact counts
  - the main contact rule and the effect of changing a contact's organization
  - timelines
  - the dashboard's figures, against a known set of records
  - the sample data: its counts, plus late deals and overdue follow-ups whatever date it runs on

  Each test uses its own temporary database.
- **Vitest (frontend).** It covers formatting, the late and overdue tests, the totals and expected revenue rule, the deal form filling in probability and close date when the stage changes, and the table's search and sort.
- **Playwright Test, in the installed Chrome.** It starts its own backend and frontend on separate ports, with its own database. It walks through the success criteria in `intent.md`:
  - adding, searching, sorting, editing and deleting in each table
  - dragging between and within columns, then refreshing
  - logging activities and follow-ups, and marking them done
  - the dashboard updating
  - no errors in the browser console on any page

Passing tests isn't the finish line. Success criterion 8 in `intent.md`, a full walk-through by a person in a real browser, still applies.

## 3. Not in the MVP

The list under Constraints in `intent.md` applies. This spec adds nothing to it, and nothing in this spec should be read as bringing any of it back.
