# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue, which can be marked done right there. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, its deals and one timeline of everything logged on them, newest first.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them, including activities on deals where they're the main contact.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted:

- Deleting an organization also deletes its contacts, its deals and their activities.
- Deleting a contact also deletes their activities, and their deals are left with no main contact.
- Deleting a deal also deletes its activities.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. An activity logged on a deal also appears in the timeline of the deal's main contact. A follow-up shows on the dashboard as a task until it's marked done, from the dashboard or from any timeline it appears in. Activities can be edited and deleted too. When a deal moves to another stage, including into or out of Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. When a deal is won, its main contact becomes a customer if they weren't one already, and their timeline notes it.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to (optional, as a new lead may not have one yet), and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization it is with, its main contact (optional, and someone at that organization), its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Every deal has an organization. Each stage has a usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. When a deal moves to Won or Lost, its close date becomes that day, and it can still be changed by hand. A Won or Lost deal can be moved back to an open stage, and keeps its close date when it does.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data for a small business that sells services or software to other companies, so every screen looks alive the first time it starts: about 15 organizations across several industries, 50 contacts at every status, 40 deals at every stage worth $5,000 to $150,000 each (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and 100 activities with some follow-ups due soon and some overdue. Its dates are set relative to the day it's loaded, so this stays true whenever the data is reset.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. Dates and amounts are shown US style, such as Nov 29, 2026 and $12,500.

It covers the basics of accessibility: readable contrast, every control labelled, forms and tables usable with the keyboard, and a deal's stage can be changed from its edit form as well as by dragging.

## Affected users and systems

- One salesperson at a small business that sells services or software to other companies, using Accountable on their own computer every day. Their deals are typically worth $5,000 to $150,000 and take weeks to a few months to close. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- Node and uv are installed first, and there's a documented one-time install step. After that, it runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- It works in the latest Chrome, Edge, Safari and Firefox, and is tested in Chrome.
- It stays quick with a few thousand of each kind of record.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; formal accessibility compliance (WCAG) or moving pipeline cards by keyboard.

## Success criteria

1. Someone non-technical can follow the documented one-time install, start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, says what will happen to the linked records, and then does exactly that. The reset command brings back the sample data, with late deals and overdue follow-ups whatever the day.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. An organization's page shows one timeline of everything logged on its contacts and deals.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Moving a deal to Won or Lost sets its close date to that day, winning it makes its main contact a customer, and a closed deal can be moved back to an open stage.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. An activity on a deal also appears in its main contact's timeline. Follow-ups show on the dashboard as upcoming or overdue until they're marked done, from the dashboard or a timeline.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline. Dates and amounts are US style, and the accessibility basics above are met.
8. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
