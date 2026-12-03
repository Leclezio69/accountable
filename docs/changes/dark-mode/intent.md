# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- The toggle is an icon button at the top right of each page, in the page header row.
- Dark mode uses the brand's dark surfaces: page background `#04232E`, black panels and cards.
- Midnight nearly disappears on those surfaces, so in dark mode Won and Lost swap: Won and Customer become a Sea Mist fill with Midnight text, and Lost becomes a dark slate fill with Sea Mist text. The sidebar stays Midnight.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser (localStorage), so each browser keeps its own. No backend change.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
