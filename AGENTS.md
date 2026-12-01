# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` and see it pass before calling a piece of work done. It runs the frontend tests (type check and Vitest), the backend tests (pytest) and the end-to-end tests (Playwright, in Chrome), and exits non-zero if any test fails. It stops at the first part that fails, so fix that and run it again. A test left marked `.only` also fails it.

Each part runs alone with `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`. The end-to-end tests start their own app on ports 8001 and 5174 with their own database, so nothing else needs to be running.
