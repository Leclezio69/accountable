# Spec: Accountable

This spec describes Accountable as it stands today: what it does (requirements) and how it's built and how it looks (design). It's the first thing to read before any change. Each change updates it, so that once the change is merged it still describes the whole product. The look follows the brand skill in `.claude/skills/brand/`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer, like a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

- **Who uses it.** One salesperson at a small business that sells services or software to other companies, using Accountable on their own computer every day. Their deals are typically worth $5,000 to $150,000 and take weeks to a few months to close. No other systems are involved.
- **What's in it.** Five sections (Dashboard, Organizations, Contacts, Deals and Pipeline), four kinds of record (organizations, contacts, deals and activities), and realistic sample data on first start. Section 1 has the details, and section 3 lists what isn't in it yet.
- **How it looks.** A light mode, which is the default, and a dark mode, switched with a button on every page.

## Concerns

These are the places where the requirements would leave a gap, or where two of them pull against each other, and how each one is settled. The requirements, code and tests refer to them as Concern 1 to 10.

1. **Won and Lost columns grow without limit.** After a year of use, the Won column could hold hundreds of cards. That makes the board slow and hard to read. *Settled:* the board's Won and Lost columns show the deals closed in the last 90 days, and say so. Every deal is still in the Deals table, and those two columns' totals cover what they show.
2. **Changing a contact's organization.** A deal's main contact must work at the deal's organization, so moving a contact to another organization (or to none) breaks that rule for their deals. *Settled:* they stop being the main contact on those deals, and the edit form says so, with the number of deals, before it saves.
3. **Which contact a deal's entries follow.** *Settled:* a contact's timeline shows the entries on every deal where they are the main contact *now*, including stage changes. If a deal's main contact changes, its entries move to the new contact's timeline. The alternative is to fix the contact when an entry is logged, which needs an extra column and gives odd results after a correction.
4. **Entries Accountable writes itself.** These are stage changes and "Became a customer". *Settled:* they can't be edited or deleted, so the timeline stays a true record. They're deleted along with their deal or contact.
5. **What the funnel counts.** "How much value reaches each stage" needs to know how far a lost deal got. *Settled:* each deal stores the furthest stage it has reached. The funnel counts every deal, of all time, at each stage up to that one, with Won as the last step. A deal lost at Proposal therefore counts at New, Qualified and Proposal.
6. **Brand colours and contrast.** For small text, about 4.5:1 is needed. The brand's pairs fall short in three ways:
   - White text on Cerulean is 3.96:1, and white text on Raspberry is 3.62:1.
   - Sea Green, Marigold and Coral on white are 1.6 to 2.4:1, which is too light for text or thin lines.

   *Settled:* use the brand colours as fills, behind Midnight text, and for chart areas and dots. Use slightly darker shades of the same hues for small coloured text, the Delete button, the Late badge and the chart line. The shades and their measured ratios are in section 2.7. Dark mode has its own shades (Concern 10).
7. **Fonts without internet.** The brand takes its fonts from Google Fonts, but the app must work offline. *Settled:* the same three fonts come from their Fontsource npm packages (`@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`). They're bundled with the app, so nothing is fetched at run time.
8. **Reopening a won deal.** A Won or Lost deal moved back to an open stage keeps its close date. *Settled:* its probability goes back to the new stage's usual figure, and its main contact stays a customer. Since the close date is usually in the past, the deal shows as Late straight away. That's on purpose, and it prompts a new date.
9. **Midnight in dark mode.** Midnight stands for Won and Customer, and fills the sidebar. On the brand's dark surfaces (page `#04232E`, black panels) Midnight nearly disappears. *Settled:* in dark mode, Won and Lost swap their looks. Won and Customer take a Sea Mist fill with Midnight text, and Lost takes a dark slate fill with Sea Mist text. The sidebar stays Midnight in both modes.
10. **Brand colours in dark mode.** Concern 6's darker shades are too dark to read on black. And with black panels, a black dialog or tooltip would vanish into the panels and the dimmed page behind it. *Settled:* as the brand asks, dark mode uses lighter shades of the same hues for coloured text. The Late badge and Delete button keep the same fill with white text in both modes. Dialogs, tooltips and messages sit on a raised surface a little lighter than black. The values and their measured ratios are in section 2.7.

## 1. Requirements

Each requirement has an ID so plans, tests and code can point to it. "Today" means the computer's local date.

### 1.1 Every screen

- **UI-1** A sidebar links to the five sections in this order: Dashboard, Organizations, Contacts, Deals, Pipeline. The current section is marked. The app opens on the Dashboard.
- **UI-2** Dates read like Nov 29, 2026, and date-times like Nov 29, 2026, 2:30 PM. Amounts read like $12,500 (whole dollars), and chart axes use the short form $50K. The date fields in forms are the browser's own date inputs.
- **UI-3** Every change is saved before the screen reports success. It's still there after a refresh and after a restart.
- **UI-4** If a save fails, the screen says so in plain words and shows the data as it was before the change. If the server can't be reached, the message says so. If a page already shows data and fetching it again fails, the data stays on screen and a message says it may be out of date.
- **UI-5** A link to a record that doesn't exist shows a "not found" message with a way back to its list.
- **UI-6** A button at the top right of every page switches between light and dark mode.
  - Light mode is the default. The app doesn't follow the device's own dark mode setting.
  - The choice is remembered in this browser, so it's still there after a refresh and after a restart. Each browser keeps its own choice.
  - A page opens straight in the remembered mode, without first showing the other one.
  - Every section follows the mode, including charts, dialogs, tooltips, messages and the browser's own date pickers and drop-down lists.

### 1.2 Tables (Organizations, Contacts, Deals)

- **TBL-1** Each table has the following:
  - a search box, which filters rows as you type, matching part of a word in the searchable columns, whatever the case
  - sortable column headings, where the first click sorts ascending, the next descending, and the heading shows which
  - an Add button
  - an Edit and a Delete button on each row
- **TBL-2** Each table starts sorted by name, A to Z. It shows 50 rows a page, with page controls and a count such as "1–50 of 2,341".
  - After a save or delete, the table stays on its page. A new search or status filter goes back to the first page.
  - If the page has no rows left, the table shows the last page.
- **TBL-3** The record's name is a link to its page.
- **TBL-4** Add and Edit open a form in a dialog. Required fields are marked, and mistakes are shown next to the field. Saving closes the dialog and updates the table. The dialog can't be closed while its save is under way, so a failure is still shown.
- **TBL-5** Delete opens a confirmation that names the record and lists what else will happen, with counts. Nothing changes until it's confirmed, and the confirmation can't be closed while the delete is under way:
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

A lead is a contact with the Lead status, so there's no separate list of leads.

- **CON-1** Fields:
  - name (required)
  - email, checked for format when given
  - phone
  - job title
  - organization (optional, as a new lead may not have one yet, with "No organization" as a choice)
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
  - close date, expected or actual (required, 30 days from today by default)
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
  - A probability or close date typed into the edit form is saved as typed, even when it matches the old value, so a change of stage in the same save doesn't replace it.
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
- **PIPE-6** If a move fails to save, that card goes back to where it was and the screen says so.
  - Other cards moved while it was saving stay where they were dropped.
  - The board fetches the deals again only once no move is still being saved, so a card being saved doesn't jump back.

### 1.8 Activities and timelines

An activity is something that happened, or needs to happen, with a contact or deal.

- **ACT-1** From a contact's or a deal's page, an activity can be logged. Its fields are:
  - type: Note, Call or Email
  - description (required)
  - when it happened: now by default, following the clock until it's changed by hand. Left alone, the server stamps the activity with the time it's saved.
  - an optional follow-up date

  The activity belongs to that contact or deal.
- **ACT-2** A timeline lists entries newest first. Each one shows:
  - its type, description and date-time
  - where it was logged, such as "on Website redesign" or "with Dana Ortiz", when that isn't the page you're on
  - its follow-up date and Done state, if it has one
- **ACT-3** On every timeline it appears in, an activity can be edited (type, description, when, follow-up date, done) or deleted. Delete asks first.
  - An edit that leaves the time alone keeps the exact time, and so the entry's place on the timeline.
  - A cleared time shows an error next to the field.
- **ACT-4** A follow-up can be marked done, and back to not done, from the dashboard or from any timeline it appears in. It is:
  - **overdue** when it's not done and its date is before today
  - **due today** when its date is today
  - **upcoming** when its date is after today

  The overdue ones show in the alert colour. If a Done tick fails to save, only that tick is undone, the follow-up goes back to its place on the dashboard, and a message says so.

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

- **A11Y-1** In both modes, small text has a contrast of at least 4.5:1. Large text, icons, focus rings and chart marks have at least 3:1. The brand's fill colours in charts are the exception noted in Concern 6.
- **A11Y-2** Every form field has a visible label. Every icon button has a name that a screen reader reads out, such as "Edit Brightpath Logistics". The mode button is read out as "Dark mode", pressed or not pressed.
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

  Section 2.12 has the files in each.
- **Choosing the database file.** The path comes from the environment variable `ACCOUNTABLE_DB`, which defaults to `data/accountable.db`. The tests point it at a database of their own.
- **Ports.** Vite's port comes from `ACCOUNTABLE_WEB_PORT` (default 5173, strict), and it proxies `/api` to `127.0.0.1` on `ACCOUNTABLE_API_PORT` (default 8000). No npm script sets environment variables inline, so the scripts work the same on Windows.
- **No migrations yet.** The schema is created when the app starts on a new database. A change to the schema means deleting `data/accountable.db`, which is then recreated with the sample data, until migrations are added.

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

All deal changes go through one backend module, `backend/rules.py`, which carries out 1.6 inside a single transaction. That way dragging, the edit form, the API and the sample data can't drift apart. For a deal whose stage changes, it does the following:

1. Sets the probability (STG-1).
2. Sets the close date (STG-2).
3. Updates `furthest_stage` (STG-6).
4. Moves the deal to the top of its new column, or to its drop position.
5. Writes the `stage_change` entry.
6. Makes the main contact a customer, with a `became_customer` entry, when the deal is won (STG-4).

**Ordering.** A drag sends the deal's new stage and the id of the card it was dropped above, or none for the bottom of the column. The server numbers that column again from 0 in the new order. Columns hold tens of deals, so this is cheap, and it works even though the board leaves out older Won and Lost deals. An unknown `before_id` is rejected and changes nothing.

**Contact changes.** Changing a contact's organization (CON-6) clears `main_contact_id` on their deals at other organizations, in the same transaction.

**Rules on both sides.** The expected revenue total, the late test and the usual probabilities exist in Python and in TypeScript. Both test suites read the same cases from `shared/rule-cases.json`, including the rounding of halves, so a difference fails a test.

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
| `POST /api/activities` | Log: type, `contact_id` or `deal_id`, description, `occurred_at`, `follow_up_date`. If `occurred_at` is left out, the server uses the time it saves the activity |
| `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Edit (including `done`) and delete. Returns 409 for automatic entries |
| `GET /api/dashboard` | Everything the dashboard shows (DASH-1 to DASH-7), worked out on the server |

- **Lists.** List endpoints return every row in one query each, using joins and aggregates. They never run one query per row. The frontend searches, sorts and pages them in memory, which is quick at a few thousand rows (RUN-4).
- **Timeline entries.** Each entry carries its contact or deal (id and name), so any timeline can show where it was logged.
- **Partial edits.** In a `PATCH /api/deals/{id}` that changes the stage, a probability or close date left out of the request is set by the rules. One that's sent is used as given. The edit form sends only the fields that changed or were typed in.

### 2.5 Frontend

- **Libraries.** These are popular, well-supported libraries, used instead of custom code. Exact versions are pinned in `package-lock.json`.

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

  Several of these are newer major versions than most examples online (React Router 8, TanStack Table 9, Vite 8, Vitest 5 and Recharts 3), so follow the installed package's types and that version's docs.
- **Styling.** Plain CSS with the design tokens from 2.7 as CSS variables, and CSS Modules for each component. This needs no extra build tools. Every colour, including the see-through ones and the shadows, is a token. Component styles and chart settings only name tokens and never hold a colour value of their own, so a mode is just one set of token values.
- **Light and dark mode.** Light mode's tokens are set on `:root`, and dark mode's are set on `:root[data-mode='dark']`, which also sets `color-scheme: dark` so the browser draws its own date pickers, drop-down lists and scrollbars dark (UI-6). Charts take their colours from the same CSS variables, so they change with the mode without being drawn again. The mode needs no library:
  - The choice is kept in `localStorage` under `accountable-mode`, as `light` or `dark`. Anything else, or storage that can't be read, means light.
  - A short inline script in `index.html` reads the choice and sets `data-mode` on `<html>` before the page is drawn, so a reload doesn't flash the other mode.
  - The toggle reads the mode from `<html>`, and on a click flips `data-mode` and saves the choice. If saving fails, the mode still changes for this visit.
  - The mode lives only in the browser. The backend knows nothing about it.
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
  - the mode toggle
- **Shared logic.** Formatting, the late and overdue tests, and the totals and expected revenue rule (DEAL-4) live in small pure functions, each with unit tests.
- **Dates and times.** Date-only values, such as close dates and follow-up dates, are read as local dates in one helper, so they don't slip by a day. Activity times are stored in UTC, and shown and entered in local time.
- **Fetching again.** Only a request that couldn't reach the server is retried. A failed refresh keeps the last data on screen with a message (UI-4).
- **The board's data.** The board reads the same deal list as the Deals table. When a card is dropped, the board's copy applies the new stage's usual probability, and today's date for Won and Lost, so its totals change straight away (PIPE-4). Then it saves the move, and the server's answer replaces the board's copy. If the save fails, it undoes that move only (PIPE-6).
- **Drag versus click.** A drag starts only after the pointer moves a few pixels, so a click still opens the deal.

### 2.6 Screens

All screens are laid out for laptop and desktop screens, 1280px wide and up, and still work at 1024px. If the board doesn't fit, it scrolls sideways inside its own area. The sidebar is 240px wide, and the content area has up to 1360px of width with 32px around it. Every screen comes in light and dark mode, with the same layout in both.

**Mode toggle**

- An icon button like the others (32px, no fill until hovered), showing a moon in light mode and a sun in dark mode. It's named "Dark mode" and is pressed in dark mode (2.8).
- It's always the last item on the right of the page's title row:
  - Dashboard: after today's date
  - Organizations, Contacts and Deals: after the Add button
  - Pipeline: after the figures
  - record pages: in the header panel, after Edit and Delete
  - "not found": at the top right of its panel
  - a record page that's still loading or couldn't load: on the right of its message line

**Sidebar**

- Midnight fill with Sea Mist text, and the brand name in white, in both modes.
- The current section is a Sea Green pill with Midnight text. Hovered items get a faint Sea Mist wash.
- Inside the sidebar the focus ring is Sea Green, since Cerulean is too dark to see on Midnight.

**Dashboard**

The dashboard sits on a 12-column grid with 24px gaps.

1. Page title "Dashboard", with today's date as an accent line in Instrument Serif on the right, such as "Sunday, November 29, 2026".
2. First row:
   - **Open pipeline panel** (8 columns). It shows the open pipeline's value as the hero figure, with the count of open deals under it, and expected revenue beside it. Below them is one bar split into the four open stages, sized by value, with 2px gaps. Under the bar, four columns give each stage's name, count, value and expected revenue. This panel covers DASH-1's first two figures and DASH-4.
   - **Two stat tiles stacked** (4 columns): Won this month and Overdue follow-ups. Each has an icon mark on the right. When anything is overdue, the follow-ups tile's figure and mark turn to the alert colour.
3. Second row: revenue won as a line chart (8 columns), and the sales funnel (4 columns).
   - The line has a dot on every month, each ringed in the panel colour, with the latest month's dot larger and its value labelled at the line's end.
   - The funnel is a stack of tapered steps with a small gap between them, each as wide as its share of New's value, with the stage's name, value, count and share beside it. Won takes the Won fill from 2.7: Midnight in light mode, Sea Mist in dark mode.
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

1. Page title, with the open pipeline's total value, expected revenue and deal count on the right of the same row. The figures' labels sit on the title's baseline, and their numbers below.
2. Six columns sitting on the page background. Each column header is a rounded block filled with the stage's tint, with ink text. Won and Lost use their fill and text from 2.7, which swap in dark mode (Concern 9). Each header has:
   - the stage name, the count and an Add deal button on the top line
   - the total value in JetBrains Mono, large
   - the expected revenue under it

   Won and Lost add the caption "Closed in the last 90 days".
3. Cards are panel-coloured (white, or black in dark mode), rounded, and have no outline. From top to bottom, each card shows:
   - the value in JetBrains Mono, with the Late badge on the right when the deal is late
   - the deal's name as a link, and its organization
   - the close date (in the alert colour when late), and the probability as a short meter in the stage's colour with the percentage beside it. Won and Lost cards use a grey meter.
4. A card being dragged lifts with a shadow, and a gap opens where it will land.

**Chosen mockup.** The look follows mockup 2, Midnight (`docs/mockups/2-midnight.html`), chosen from three on November 29, 2026. Its screenshots are `2-midnight-dashboard.png` and `2-midnight-pipeline.png` in the same folder. The sidebar, dashboard and pipeline descriptions above follow it.

Compared with the other two mockups, Midnight:

- has the only dark sidebar, which frames the white panels and makes the current section easy to spot
- leads the dashboard with the money in the open pipeline, shown large, with its split by stage in the same panel
- fills the pipeline's column headers with the stage colours, so each column can be told apart at a glance, and Won and Lost stand out as closed
- puts the value first on each card

The other two mockups stay in `docs/mockups/` for reference. Where a mockup and this spec disagree, this spec wins: for example, the page margins (32px) and the label size (12/16) follow this spec. Tables weren't in the mockups, so they follow 2.7 as written.

Dark mode has no mockup. It follows the brand's dark surfaces and the dark values in 2.7.

### 2.7 Visual design

**Colour tokens.** All colours live in `tokens.css`. Most tokens have one value for each mode, and the rest are the same in both. Light mode's ratios are measured against white (`#FFFFFF`) and the light page (`#F0F4F5`). Dark mode's are measured against black (`#000000`), the dark page (`#04232E`) and, where text can appear in a dialog or tooltip, the raised surface (`#102F3A`).

*Surfaces and text*

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F0F4F5` | `#04232E` | page background |
| `--panel` | `#FFFFFF` | `#000000` | panels, cards, form fields |
| `--raised` | `#FFFFFF` | `#102F3A` | dialogs, tooltips and messages. In light mode it's the same as `--panel` |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | all text and icons. Light 12.1:1 on white, 10.9:1 on page. Dark 14.4:1, 11.2:1, 9.7:1 |
| `--ink-muted` | `#4C727E` | `#8AA3AB` | secondary text, axis labels, placeholders. Light 5.2:1 and 4.7:1. Dark 7.9:1, 6.2:1, 5.3:1 |
| `--divider` | `#E3EAEC` | `#1F3A44` | lines between table rows and chart gridlines, never round a panel or along one edge of it |
| `--hover` | `#F5F8F9` | `#0B2833` | row and button hover |
| `--field-border` | `#CDD8DB` | `#4A6670` | the outline of form fields and the search box |
| `--chart-cursor-line` | `#CDD8DB` | `#4A6670` | the line under the pointer on the revenue chart, a faint guide in both modes |

*Brand colours and their shades*

| Token | Light | Dark | Use |
|---|---|---|---|
| `--sea-green` | `#06D6A0` | same | primary button fill (Midnight text 6.4:1), New stage, Lead status, chart fills |
| `--sea-green-hover` | `#05C492` | same | primary button hover |
| `--sea-green-line` | `#04A57B` | `#06D6A0` | the revenue line on the chart. Light 3.2:1 on white. Dark 11.1:1 on black |
| `--sea-green-text` | `#037C5D` | `#44E0B8` | Sea Green text. Light 5.2:1. Dark 12.6:1, 9.8:1, 8.5:1 |
| `--marigold` | `#FFC145` | same | Qualified stage and status (Midnight text 7.5:1) |
| `--marigold-text` | `#8A6825` | `#FFD074` | Marigold text. Light 5.1:1. Dark 14.5:1, 11.3:1, 9.8:1 |
| `--coral` | `#F78C6B` | same | Proposal stage (Midnight text 5.1:1) |
| `--coral-text` | `#A15B46` | `#F9A990` | Coral text. Light 5.1:1. Dark 11.1:1, 8.6:1, 7.5:1 |
| `--cerulean` | `#118AB2` | same | Negotiation stage, and the focus ring. Light 4.0:1. Dark 5.3:1, 4.1:1, 3.6:1, all enough for a ring |
| `--cerulean-text` | `#0F7799` | `#4DB4DC` | links and Cerulean text. Light 5.1:1. Dark 8.9:1, 6.9:1, 6.0:1 |
| `--raspberry` | `#EF476F` | same | alert dots and chart marks |
| `--raspberry-text` | `#C43A5B` | `#F4708F` | overdue text and field errors. Light 5.1:1. Dark 7.6:1, 5.9:1, 5.1:1 |
| `--raspberry-fill` | `#C43A5B` | same | Late badge, Delete button and the alert stat tile mark, with white text (5.1:1) |
| `--raspberry-fill-hover` | `#AD3350` | same | Delete button hover |
| `--midnight` | `#073B4C` | same | the sidebar, and text on a Sea Green fill |
| `--sea-mist` | `#CDD8DB` | same | text on the sidebar |
| `--white` | `#FFFFFF` | same | the brand name in the sidebar, and text on `--raspberry-fill` |

Text on a Sea Green fill (the primary button, the sidebar's current section and the brand mark) is Midnight in both modes, never `--ink`.

*Won and Lost* (Concern 9)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--won-fill` / `--won-text` | Midnight / Sea Mist | Sea Mist / Midnight | Won and Customer badges, the Won column header, the funnel's Won step (8.3:1 in both modes) |
| `--lost-fill` / `--lost-text` | Sea Mist / Midnight | `#2E4A54` / Sea Mist | Lost badge and column header. Light 8.3:1. Dark 6.5:1 |
| `--won-focus` | `#06D6A0` | `#073B4C` | the focus ring inside the Won column header, where Cerulean wouldn't show (6.4:1 light, 8.3:1 dark) |
| `--lost-focus` | `#073B4C` | `#CDD8DB` | the focus ring inside the Lost column header, where Cerulean wouldn't show (8.3:1 light, 6.5:1 dark) |

*See-through colours and shadows*

| Token | Light | Dark | Use |
|---|---|---|---|
| `--shadow-lift` | `0 6px 24px rgba(7, 59, 76, 0.16)` | `0 6px 24px rgba(0, 0, 0, 0.6)` | dragged cards, dialogs, tooltips, messages |
| `--shadow-small` | `0 1px 2px rgba(7, 59, 76, 0.08)` | `0 1px 2px rgba(0, 0, 0, 0.4)` | the chosen choice in the status filter |
| `--scrim` | `rgba(7, 59, 76, 0.4)` | `rgba(0, 0, 0, 0.6)` | behind a dialog |
| `--drop-gap` | `rgba(7, 59, 76, 0.06)` | `rgba(205, 216, 219, 0.06)` | the gap where a dragged card will land |
| `--chart-cursor` | `rgba(7, 59, 76, 0.05)` | `rgba(205, 216, 219, 0.06)` | the band under the pointer on bar charts |
| `--tint-hover` | `rgba(255, 255, 255, 0.55)` | `rgba(255, 255, 255, 0.1)` | Add deal hover on the open stages' column headers |
| `--won-hover` | `rgba(205, 216, 219, 0.15)` | `rgba(7, 59, 76, 0.12)` | Add deal hover on the Won column header |
| `--sidebar-hover` | `rgba(205, 216, 219, 0.1)` | same | hovered sidebar items |

The tints are 16% of the colour on white in light mode, and 24% of the colour on black in dark mode. Cerulean's dark tint is 36% instead, since at 24% it matches the dark page. Text on a tint is `--ink`:

| Colour | Light tint | Midnight on it | Dark tint | Sea Mist on it |
|---|---|---|---|---|
| Sea Green | `#D7F8F0` | 10.7:1 | `#013326` | 9.6:1 |
| Marigold | `#FFF5E1` | 11.2:1 | `#3D2E11` | 9.0:1 |
| Coral | `#FEEDE7` | 10.6:1 | `#3B221A` | 10.1:1 |
| Cerulean | `#D9ECF3` | 9.9:1 | `#063240` | 9.4:1 |
| Raspberry | `#FCE2E8` | 9.9:1 | `#39111B` | 11.4:1 |

In both modes, every tint and the Won and Lost fills must stand out from the page background, because the pipeline's column headers sit straight on it: each is at least 15 apart in RGB (the straight-line distance between the two colours). Every fill that holds a focusable control has at least 3:1 against the focus ring drawn on it: Cerulean on the tints, and `--won-focus` and `--lost-focus` on the Won and Lost fills.

**Stages and statuses.** The open stages follow the brand's order for things side by side. The Won colour means closed and won: Midnight in light mode, Sea Mist in dark mode. Raspberry is kept for things that need attention, so it never stands for a stage.

| | Colour | Badge |
|---|---|---|
| New | Sea Green | tint, ink text, dot |
| Qualified | Marigold | tint, ink text, dot |
| Proposal | Coral | tint, ink text, dot |
| Negotiation | Cerulean | tint, ink text, dot |
| Won | `--won-fill` | `--won-fill` fill, `--won-text` text |
| Lost | `--lost-fill` | `--lost-fill` fill, `--lost-text` text |
| Lead / Qualified / Customer | Sea Green / Marigold / Won | the same badges as New / Qualified / Won |
| Late, overdue | Raspberry | `--raspberry-fill` fill, white text, clock icon |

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

- Primary button: Sea Green fill with Midnight text, in both modes.
- Secondary button: page-background fill with ink text.
- Delete button: `--raspberry-fill` with white text.
- Icon buttons have no fill until hovered.
- Form fields: `--panel` fill, ink text and a 1px `--field-border` outline.
- The focus ring is 2px Cerulean, with a 2px gap, in both modes. The sidebar and the Won and Lost column headers use their own ring colour, as in the tables above.

**Charts.**

- Gridlines are horizontal only, in `--divider`. Axis labels are 12px JetBrains Mono in `--ink-muted`.
- A money axis starts at zero and rises in about four round steps (1, 2, 2.5 or 5 times a power of ten), up to the first step at or above the largest value, so the line has room above it.
- Values are labelled directly where there's room. Tooltips use `--raised` with a shadow.
- No legends where the colour is already named on the chart.

**Words.** Plain business English with short labels, such as "Add deal", "Log activity", "Mark done" and "Delete organization". No exclamation marks, and no jargon. Money always shows its $ sign.

### 2.8 Accessibility in practice

- Tables are real HTML tables. Each sort heading is a `<button>` inside its `<th>`, with `aria-sort` set.
- Forms use native inputs and drop-down lists (`<select>`), with `<label for>` on each. Errors are linked with `aria-describedby`.
- Dialogs come from Radix, which traps focus, closes on Escape and returns focus afterwards. In delete confirmations, Cancel has focus first.
- Each pipeline card's name is an ordinary link, so keyboard users open the deal and change its stage in the form (DEAL-6). Cards can't be moved by keyboard.
- The Done checkboxes are labelled with the follow-up, such as "Mark done: Call Dana about the renewal".
- The mode toggle is a `<button>` named "Dark mode", with `aria-pressed` set to true in dark mode. Its name stays the same, and only its pressed state and icon change.

### 2.9 Sample data

The sample data is for a small business that sells services or software to other companies, so every screen looks alive the first time the app starts. The seed runs in the backend. It uses a fixed random seed, so every reset produces the same records, dated from the day it runs. It takes "today" as a parameter so tests can run it as if on any date. It deletes and refills every table in one transaction, rather than replacing the file, so it works while the app is running.

- **15 organizations** across at least 8 industries, such as Healthcare, Logistics, Retail, Financial services, Manufacturing, Education, Hospitality and Professional services.
  - The names are made up.
  - Websites use the reserved `.example` domain, such as `https://brightpath-logistics.example`, so none can belong to a real company.
- **50 contacts:** about 20 leads, 15 qualified and 15 customers, with about 5 leads not yet linked to an organization.
  - Emails use the same `.example` domains. (The email check accepts `.example` but rejects `.test`, so test data uses `.example` too.)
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
| `npm run dev` | Starts the backend (uvicorn on 127.0.0.1:8000, with reload) and the frontend (Vite on localhost:5173) together, using `concurrently` |
| `npm run seed` | Resets the database to fresh sample data |
| `npm test` | Runs the frontend tests (type check and Vitest), then pytest, then Playwright, and stops at the first part that fails. A test left marked `.only` also fails it |
| `npm run test:frontend`, `test:backend`, `test:e2e` | Each part on its own |

- **Running Python.** Python always runs through `uv run`.
- **Ignored files.** `data/`, `node_modules/`, `.venv/`, build output and test reports are git-ignored.
- **Documentation.** `docs/STATUS.md` explains how to install and run the app. `README.md` is the course's own guide and stays as it is.

### 2.11 Testing approach

- **pytest (backend, `backend/tests/`).** Each test uses its own temporary database and a fixed today. It covers the following:
  - the stage rules: probability, close date, entries, customer status, furthest stage and positions (`test_rules.py`)
  - each record type through the API, including validation, 404s, the main contact rule and changing a contact's organization (`test_organizations_api.py`, `test_contacts_api.py`, `test_deals_api.py`, `test_activities_api.py`)
  - what each delete removes, and the impact counts (`test_deletes.py`)
  - timelines (`test_timelines.py`)
  - the dashboard's figures, against a known set of records (`test_dashboard.py`)
  - the sample data, run as if on several dates: its counts, plus late deals and overdue follow-ups whatever the day (`test_seed.py`)
  - the schema, start-up seeding and `ACCOUNTABLE_DB` (`test_schema.py`, `test_startup.py`)
  - with 3,000 of each record, lists and timelines use the same number of queries as with 10, and answer in under a second (`test_performance.py`)
- **Vitest (frontend, next to the code it tests).** It runs in a fixed US time zone, so a date that slips by a day fails a test. It covers formatting, the late and overdue tests and the totals rule (reading `shared/rule-cases.json`), token contrast, the board's totals and local moves, the chart axis, the data table's search, sort and paging, the delete confirmation, badges, the API wrapper's errors, the deal, contact and activity forms, the activity composer, the instant updates for moves and Done ticks, and the mode toggle. The token contrast tests check the ratios in 2.7 for each mode separately, including each focus ring on the fill it sits on and each tint against the page.
- **Playwright Test (`e2e/`, in the installed Chrome).** It starts its own backend on port 8001 and frontend on port 5174, with its own database at `data/e2e.db`, which it reseeds before each run. So it never touches your data and can run alongside `npm run dev`. Tests run one at a time, and any test whose page logs a console error fails. It covers:
  - every page loading, the sidebar, "not found", labels and names, and working with every request outside localhost blocked (`smoke.spec.ts`)
  - adding, searching, sorting, editing and deleting in each table, and the record pages (`organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`)
  - dragging between and within columns, then refreshing, and a failed move (`pipeline.spec.ts`)
  - logging activities and follow-ups, and marking them done (`activities.spec.ts`)
  - the dashboard updating (`dashboard.spec.ts`)
  - keyboard use (`keyboard.spec.ts`)
  - resetting the sample data while the app runs (`reset.spec.ts`)
  - light mode by default, switching to dark mode, the choice kept after a reload and in other sections, and switching back (`mode.spec.ts`)

**Not covered by the tests.** These are checked by a person:

- the look of each screen in both modes against this spec, and in light mode against the chosen mockup
- the install from a clean start (RUN-1)
- that the server listens on 127.0.0.1 only (RUN-2): the smoke test proves the app works offline, and the `--host 127.0.0.1` in the `dev` script is checked in review
- Edge, Safari and Firefox (RUN-3), as the tests only run in Chrome
- a walk-through of every section and action in a real browser, with no errors in the console. Passing tests is necessary, but it isn't enough.

### 2.12 Code layout

**Root**

- `package.json` holds the npm workspace for `frontend/`, the scripts in 2.10, `concurrently` and `@playwright/test`.
- `pyproject.toml` holds the backend packages, the dev group (pytest, httpx) and the pytest settings. `backend/` is an installable package built with `uv_build`, so `import backend` works from any folder.
- `playwright.config.ts` sets up the end-to-end tests as in 2.11.
- `shared/rule-cases.json` holds the rule cases both test suites read (2.3).

**Backend (`backend/`)**

| File | What it holds |
|---|---|
| `main.py` | The FastAPI app. It creates the schema and seeds a new database on start (DATA-1), includes each record type's router, and gives errors one JSON shape: 404, 409, and 422 with a message for each field |
| `settings.py` | The database path from `ACCOUNTABLE_DB`, and `today()` as a FastAPI dependency that tests can override |
| `db.py` | The engine, with `PRAGMA foreign_keys = ON` and a busy timeout on every SQLite connection, and schema creation |
| `tables.py` | All four SQLAlchemy Core tables from 2.2, their check and their indexes |
| `rules.py` | Every deal change (2.3): the stage rules, ordering, the expected revenue total, the late test, and clearing the main contact when a contact changes organization |
| `fields.py` | Request field types the record modules share, so trimming and empty values work the same everywhere |
| `organizations.py`, `contacts.py`, `deals.py` | Each record type's router, request and response models, and queries, including impact counts and timeline routes. `deals.py` also has `move` |
| `activities.py` | The same for activities, plus the three timeline queries the other record modules call |
| `dashboard.py` | `GET /api/dashboard` and its figures |
| `seed.py` | The sample data (2.9). It runs as `python -m backend.seed` |
| `tests/` | The pytest files (2.11), with `conftest.py` |

- **One record type, one module.** Its routes, models and queries sit together, so a change to deals is made in `deals.py`. If a module grows past about 400 lines, it becomes a folder.
- **No extra layers.** There are no service or repository layers, no generic base classes, and no dependency injection beyond FastAPI's own `Depends`.
- **Ready for Postgres.** Queries use SQLAlchemy Core only, with no SQLite-only functions, so moving to Supabase's Postgres changes the connection and not the queries. For example, the dashboard groups won deals by month in Python. SQLite-only settings stay in `db.py`.
- **Adding an area.** A new area, such as invoices, adds its tables to `tables.py`, gets its own module, and is included in `main.py`.

**Frontend (`frontend/src/`)**

| Folder | What it holds |
|---|---|
| `main.tsx`, `App.tsx` | Font imports, the query client, the router with the routes in 2.5, and the Sonner toaster |
| `styles/` | `tokens.css` holds the tokens from 2.7 as CSS variables, light mode on `:root` and dark mode on `:root[data-mode='dark']`. `global.css` holds the type scale, the reset and the focus ring. Both are linked from `index.html`, so they apply before the first paint |
| `lib/` | Logic with no UI: the `fetch` wrapper (`api.ts`), formatting and dates, the shared rules, the stages and statuses with their names, colours and usual probabilities, reading a record id from the page address, and reading and saving the mode (`mode.ts`) |
| `components/` | Shared UI that doesn't fetch or change records: the app shell, sidebar, page header, data table, record dialog, delete confirmation, field, badges, stat tile, not-found message and mode toggle |
| `features/organizations/`, `contacts/`, `deals/` | Each record type's list page, record page, form, delete confirmation and `queries.ts` with its TanStack Query hooks. Contacts and deals also have the short lists shown on other records' pages |
| `features/activities/` | The timeline, activity composer, activity form, follow-up list and their queries, including the instant Done ticks |
| `features/pipeline/` | The board, columns and cards, `board.ts` with the board's pure logic (totals, the 90-day filter, local moves and working out `before_id`), and the move with its instant update |
| `features/dashboard/` | The dashboard page, its panels and charts, the chart axis and shared chart styling |
| `test/` | Test set-up and a render helper |

- **A file lives in the feature whose data it shows.** Features can import from each other. For example, the pipeline uses `DealForm` from `deals/`, and the record pages use `Timeline` from `activities/`.
- **No extra layers.** There's no state management beyond TanStack Query, and no wrappers around the libraries in 2.5.
- **Adding an area.** A new area is one folder in `features/`, its routes in `App.tsx` and a link in the sidebar.
- Unit tests sit next to the code they test, as `*.test.ts(x)`.

**End-to-end (`e2e/`)**

`fixtures.ts` has a fixture that fails any test whose page logs a console error or throws, a helper that makes records through the API with unique names, a drag helper for dnd-kit, and a helper that runs the seed against the e2e database. The spec files are listed in 2.11.

## 3. Not in the product yet

None of these are in Accountable today, and nothing in this spec should be read as bringing any of them in:

- sign-in, user accounts or several users sharing the same data, and a record of who did what
- making Accountable available beyond the computer it runs on (later, Supabase will provide sign-in and the database, and it will be deployed to Render)
- a layout for phones
- following the device's own light or dark setting
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags or custom fields
- changing the pipeline stages
- importing or exporting data
- formal accessibility compliance (WCAG), or moving pipeline cards by keyboard
- database migrations (2.1)
