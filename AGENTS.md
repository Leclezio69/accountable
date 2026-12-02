# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/spec.md`: what Accountable is and does, and how it's built
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/STATUS.md`: how to run it and what's done so far
- `docs/REVIEW.md`: how changes are reviewed
- `docs/changes/<branch name>/`: one folder for each change

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has a folder named after its branch, `docs/changes/<branch name>/`, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built).

Only read the current change's folder, the one named after the current branch (`git branch --show-current`). Don't read the other folders: they're records of past changes and may no longer be true. If the current branch has no folder, read none of them.

## Tests

Run `npm test` and see it pass before calling a piece of work done. It runs the frontend tests (type check and Vitest), the backend tests (pytest) and the end-to-end tests (Playwright, in Chrome), and exits non-zero if any test fails. It stops at the first part that fails, so fix that and run it again. A test left marked `.only` also fails it.

Each part runs alone with `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`. The end-to-end tests start their own app on ports 8001 and 5174 with their own database, so nothing else needs to be running.
