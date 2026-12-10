# Plan: dark mode

This plan builds what `docs/changes/dark-mode/intent.md` asks for, as `docs/spec.md` describes it. The spec is already updated for this change in the working tree (UI-6, Concerns 9 and 10, 2.5, 2.6, 2.7, 2.8 and 2.11) and is committed with it. Requirement IDs such as UI-6 point to the spec. Where this plan and the spec disagree, the spec wins.

No new dependencies. The mode needs CSS variables, `localStorage` and Lucide's `Moon` and `Sun` icons, which are already in `lucide-react` 1.84.0. The backend doesn't change.

## 1. Files that change

### Frontend styles

| File | Change |
|---|---|
| `frontend/index.html` | A short inline script in `<head>` reads `accountable-mode` from `localStorage` and sets `data-mode="dark"` on `<html>` when it's `dark`. Anything else, or storage that throws, leaves light. It also links `src/styles/tokens.css` and `src/styles/global.css`, so the colours are in place before the first paint (Risk 4) |
| `frontend/src/main.tsx` | Drops the two stylesheet imports, now linked from `index.html`. The font imports stay |
| `frontend/src/styles/tokens.css` | Every token in spec 2.7. Light values on `:root`, which are today's colours. Dark values on `:root[data-mode='dark']`, which also sets `color-scheme: dark` |
| `frontend/src/styles/global.css` | The primary button's text becomes `--midnight` and its hover `--sea-green-hover`. The Delete button uses `--raspberry-fill`, `--white` and `--raspberry-fill-hover`. The toast rule matches Sonner's own selector so the tokens win, and uses `--raised` (Risk 2). A `.page-message` row holds a record page's loading or error line with the toggle on its right |
| `frontend/src/styles/tokens.test.ts` | Reads the light and dark blocks separately, checks each mode's ratios, and fails on any colour value outside `tokens.css` (Risk 6) |

### Shared components and logic

| File | Change |
|---|---|
| `frontend/src/lib/mode.ts` (new) | Reads the stored mode (anything other than `dark` means light), applies it to `<html>`, and saves it. A save that throws is ignored, so the mode still changes for this visit |
| `frontend/src/components/ModeToggle.tsx` (new) | The icon button from spec 2.6 and 2.8: the global `.icon-button` look, a moon in light mode and a sun in dark mode, named "Dark mode", with `aria-pressed`. It keeps the mode in React state, starting from `<html>`'s attribute |
| `frontend/src/components/PageHeader.tsx` | Always draws the right side, with the toggle last. This places it on the Dashboard, the three lists and the Pipeline, including while their data loads |
| `frontend/src/components/NotFound.tsx`, `NotFound.module.css` | The toggle at the top right of the panel |
| `frontend/src/components/Sidebar.module.css` | `--midnight` fill, `--white` brand name and hover text, `--sidebar-hover`, and Midnight text on the Sea Green mark and current item (Risk 1) |
| `frontend/src/components/Badge.module.css` | Won and Lost use `--won-fill`/`--won-text` and `--lost-fill`/`--lost-text`. Late uses `--raspberry-fill` and `--white` |
| `frontend/src/components/StatTile.module.css` | The alert mark uses `--raspberry-fill` and `--white` |
| `frontend/src/components/Dialog.module.css` | `--scrim` behind, `--raised` for the dialog |
| `frontend/src/components/Field.module.css`, `DataTable.module.css` | Field and search box outlines use `--field-border` instead of `--sea-mist` |
| `frontend/src/lib/stages.ts` | Won's colour and tint become `--won-fill`, and Lost's `--lost-fill`. The funnel's Won step follows from this |

### Features

| File | Change |
|---|---|
| `features/organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx`, `deals/DealPage.tsx` | The toggle after Edit and Delete in the header panel. The loading and error lines sit in `.page-message` with the toggle on the right |
| `features/pipeline/Pipeline.module.css` | Won and Lost headers use the Won and Lost tokens, with `--won-focus` and `--lost-focus` rings. Add deal hovers use `--tint-hover` and `--won-hover`. The drop gap uses `--drop-gap` |
| `features/contacts/ContactsPage.module.css` | The chosen filter's shadow uses `--shadow-small` |
| `features/dashboard/chartStyle.ts` | Tooltips use `--raised`, and the bar chart's band uses `--chart-cursor`. The comment stops saying "white panels" |
| `features/dashboard/RevenueChart.tsx` | The hovered dot's ring is `--panel`, replacing Recharts' white default (Risk 3) |

### Tests

- New: `lib/mode.test.ts`, `components/ModeToggle.test.tsx`, `e2e/mode.spec.ts`.
- Updated: `tokens.test.ts`, `PageHeader.test.tsx`, `NotFound.test.tsx`, and the three record page tests. `stages.test.ts` and `e2e/keyboard.spec.ts` only if they depend on what changed (Risk 9).

### Docs

- `docs/spec.md`: already updated. Any gap found while building is fixed there too.
- `docs/STATUS.md`: dark mode added to Done.
- `docs/changes/dark-mode/`: this plan, and `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

## 2. Order of work

Light mode is made fully token-driven first, with no visible change. Dark values go in next, then the toggle, then the end-to-end test. Each phase ends with `npm run check:quick` passing.

### Phase 1: Everything through tokens, light mode unchanged

1. Before changing any code, run `npm run seed` and take light-mode screenshots of every page at 1440×900 into git-ignored `test-results/light-before/`: the Dashboard, the three lists, a record page of each kind, the Pipeline, "not found", an open form dialog, a chart tooltip and a toast.
2. Confirm in the browser how toasts are coloured today (Risk 2).
3. Add the new tokens from spec 2.7 to `tokens.css`, with light values only.
4. Replace each colour value and misused token outside `tokens.css` with its token, file by file as in section 1. This includes every `var(--ink)` used as a Midnight fill (Risk 1).
5. Fix the toast rule (Risk 2).
6. Extend `tokens.test.ts` with the light checks and the "no colour values outside `tokens.css`" check.

**Done when:** `npm run check:quick` passes and the light-mode screenshots match step 1's set, apart from toasts if you accept Risk 2's change.

**Covers:** the intent's constraints "colours stay in one place" and "light mode looks exactly as it does today"; spec 2.5 (Styling), 2.7.

### Phase 2: Dark values, and opening in the stored mode

1. Add the dark block to `tokens.css`, with `color-scheme: dark`.
2. Add the dark contrast checks to `tokens.test.ts`.
3. Write `lib/mode.ts` and its tests.
4. In `index.html`, add the inline script and link the two stylesheets. Remove their imports from `main.tsx`.
5. Set `data-mode="dark"` by hand in the browser and go through every section: tables, record pages, forms with date fields and drop-down lists, dialogs, toasts, chart tooltips and a drag on the board. Fix anything that doesn't follow the mode with a token, never a one-off override.

**Done when:** `npm run check:quick` passes and every section looks right in dark mode with the attribute set by hand.

**Covers:** UI-6 (opening straight in the stored mode; every section, chart, dialog, tooltip, message and native control follows), A11Y-1 in dark mode, Concerns 9 and 10; spec 2.5 (Light and dark mode), 2.7.

### Phase 3: The toggle

1. `ModeToggle` and its tests.
2. Put it in `PageHeader`, which covers the Dashboard, the three lists and the Pipeline.
3. Put it in the record pages' header panel after Edit and Delete, and on their loading and error lines.
4. Put it in `NotFound`.
5. Update the unit tests that assumed nothing on the right of a header.

**Done when:** `npm run check:quick` passes, and the toggle is at the right end of the title row on every page and switches the mode.

**Covers:** UI-6 (a button on every page; the choice is saved), A11Y-2 (its name and pressed state), A11Y-3 (keyboard); spec 2.6 (Mode toggle), 2.8.

### Phase 4: End-to-end

1. Write `e2e/mode.spec.ts` as listed under Proof.
2. Run the whole e2e suite. Fix any existing test the toggle affects (Risk 9).

**Done when:** `npm run test:e2e` passes.

**Covers:** the intent's success criterion 2; UI-6 end to end.

### Phase 5: Finish

1. Run `npm run seed`, then save the four screenshots of the Dashboard and the Pipeline in both modes, full page at 1440px wide, to `docs/changes/dark-mode/`.
2. Repeat Phase 1's light-mode screenshots with the toggle hidden, and compare them with the before set (Risk 8).
3. Update `docs/STATUS.md`.
4. Run `npm run check` in full.
5. Walk through every section in both modes in Chrome. Check the toggle, a date picker and a drop-down list in dark mode in Edge, Safari and Firefox (RUN-3).

**Covers:** the intent's success criteria 1 and 3; RUN-3 for the new parts.

## 3. Risks

1. **`--ink` is used as Midnight today, and it becomes Sea Mist in dark mode.**
   - The sidebar fill, the Won badge, the Won column header, the funnel's Won step (through `stages.ts`), the primary button's text, the sidebar mark and the current sidebar item all use `var(--ink)` for Midnight.
   - Left alone, dark mode would turn the sidebar Sea Mist and put Sea Mist text on Sea Green buttons.
   - Phase 1 moves each one to `--midnight`, `--won-fill` or `--won-text`. The e2e test checks the sidebar, the primary button and the Won header in dark mode.
2. **Toasts don't take the tokens today.**
   - Sonner's own rule, `[data-sonner-toaster][data-sonner-theme='light']`, is more specific than the app's `[data-sonner-toaster]` override. So toasts get Sonner's `#fff` background, its grey border and its near-black text. In light mode, that white matches `--panel`, so nobody noticed.
   - In dark mode they would stay white. The fix matches Sonner's selector, so the tokens win and toasts use `--raised`.
   - That fix changes light-mode toasts a little: Midnight text and no grey border, which is what spec 2.7 already says. I recommend accepting it. The alternative is to apply the fix in dark mode only and leave light toasts as they are.
   - This comes from reading Sonner's stylesheet. Phase 1 confirms it in the browser before fixing it.
3. **Libraries draw some colours of their own.**
   - Recharts gives the hovered dot a white ring by default (`stroke: '#fff'` in its `ActivePoints`), which would show as a white ring on black panels. `RevenueChart` sets it to `--panel`.
   - Date pickers, drop-down lists, checkboxes and scrollbars follow `color-scheme: dark`.
   - Any other default found in Phase 2 is set to a token.
4. **A white frame on reload in dark mode.**
   - In the Vite dev server, CSS imported from `main.tsx` is added by JavaScript after the module runs, so the first paint can be the browser's white. In light mode that's barely visible. In dark mode it would be a white flash, which UI-6 rules out.
   - Linking `tokens.css` and `global.css` from `index.html` makes them load before the first paint, in dev and in a build. The inline script sets `data-mode` before that.
   - An e2e test blocks the app's script and checks that the page is already dark.
5. **The inline script and `lib/mode.ts` both know the storage key.**
   - They could drift apart. The script stays a few lines long, and the e2e test covers the pair: the toggle saves, a reload reads.
6. **The contrast test would quietly test the wrong values.**
   - `tokens.test.ts` reads every `--name: #hex` in the file into one map, so dark values would overwrite light ones, and the light checks would run on dark colours.
   - It reads the two blocks separately, and checks that every dark token also exists on `:root`, so light mode never misses one.
   - I checked the spec's dark ratios with the same formula. All match spec 2.7 to one decimal place. The field outline (`#4A6670`) is 2.3:1 on the raised dialog surface. A11Y-1 doesn't cover outlines, and the field's black fill marks its edge too.
7. **Pages that draw before their data arrives.**
   - The Dashboard's header only draws its right side once its data has loaded. Record pages return a bare loading or error line.
   - `PageHeader` always draws its right side, and record pages use `.page-message`, so the toggle shows in every state.
8. **Light mode must look exactly as it does today.**
   - In light mode every new token equals the colour it replaces, so screenshots with the toggle hidden should match pixel for pixel.
   - The sample data is dated from today, so the before and after screenshots must be taken on the same day. If the work spans days, take the before set from `main` in a git worktree.
9. **Existing tests may assume the old headers.**
   - `keyboard.spec.ts` presses Tab up to 20 times to reach a row's Edit button. The toggle adds one stop, which leaves about 18. If it runs out, raise the limit a little.
   - Unit tests that count buttons, or expect nothing on the right of a header, are updated in Phase 3.
10. **Other open tabs.**
    - Switching mode in one tab changes another tab only when that tab reloads. The spec doesn't ask for more, so this change doesn't listen for storage events.

## 4. Proof

`npm test` runs every test below, and `npm run check` runs `npm test` with at least 80% unit test coverage. Every e2e test fails if the page logs a console error.

### Vitest (`frontend/src/`)

- **`styles/tokens.test.ts`**
  - **Light mode:** the existing checks, with Midnight taken from `--midnight`.
  - **Dark mode, against black, the dark page and the raised surface:**
    - every text token (`--ink`, `--ink-muted` and the five `-text` shades) has at least 4.5:1
    - the Cerulean focus ring has at least 3:1
    - the chart line has at least 3:1 on black
  - **Fills:**
    - Sea Mist on each dark tint has at least 4.5:1
    - Won and Lost text on their fills has at least 4.5:1 in both modes
    - `--won-focus` and `--lost-focus` have at least 3:1 against their fills
    - white on `--raspberry-fill` has at least 4.5:1
  - **The tokens themselves:**
    - every token set for dark mode is also set on `:root`
    - the dark block sets `color-scheme: dark`
    - no stylesheet, `.ts` or `.tsx` file outside `tokens.css` holds a colour value (hex, `rgb()`, `hsl()` or a named colour)

  This covers A11Y-1 and the "colours stay in one place" constraint.
- **`lib/mode.test.ts`**
  - nothing stored means light, `dark` means dark, any other value means light, and storage that throws means light
  - saving writes `light` or `dark` under `accountable-mode`, and a save that throws doesn't throw
  - applying a mode sets `data-mode` on `<html>`

  This covers UI-6 and spec 2.5.
- **`components/ModeToggle.test.tsx`**
  - in light mode it's a button named "Dark mode", not pressed, showing a moon
  - a click makes `<html>` dark, marks it pressed, shows a sun and saves `dark`; a second click undoes all of that and saves `light`
  - it starts pressed when `<html>` is already dark
  - when saving fails, the mode still changes
  - Space and Enter switch it

  This covers UI-6, A11Y-2 and A11Y-3.
- **`components/PageHeader.test.tsx`**
  - the toggle is the last item on the right, both with other items there and without
- **`components/NotFound.test.tsx`**
  - the panel has the toggle
- **`OrganizationPage.test.tsx`, `ContactPage.test.tsx`, `DealPage.test.tsx`**
  - the toggle comes after Edit and Delete
  - it's there while the record loads and when loading fails

### Playwright (`e2e/mode.spec.ts`, new)

Each test starts with a fresh browser, so with nothing stored.

- **Light by default:** the Dashboard opens in light mode, with "Dark mode" not pressed and the page background `#F0F4F5`.
- **Switching to dark:**
  - "Dark mode" is pressed
  - the page is `#04232E` and the panels are black
  - the sidebar stays Midnight
  - the primary button's text stays Midnight
  - the Pipeline's Won header is Sea Mist with Midnight text
- **Remembered after a reload:** after a reload, the page is still dark and the button still pressed. This is success criterion 2.
- **Opens straight in dark:** with the choice stored and the app's own script blocked, `<html>` already has `data-mode="dark"` and the page background is already dark, so there's no flash (Risk 4).
- **Every section follows:**
  - moving through each sidebar section, and a record page of each kind, keeps dark mode
  - the toggle is at the right end of the title row on each page, including "not found"
- **Charts, dialogs, tooltips and messages follow:**
  - the Add organization dialog uses the raised surface
  - a revenue chart tooltip uses the raised surface
  - a toast from a save failure, held back by the test with a server error, uses the raised surface with Sea Mist text
  - a date field's `color-scheme` is dark
- **Switching back:** a second click returns to light, and after a reload it's still light, with `light` stored.
- **A bad stored value:** anything other than `light` or `dark` in storage opens in light.
- **Keyboard:** Tab reaches the toggle with focus visible, and Enter switches the mode.

This covers UI-6, A11Y-2, A11Y-3, Concerns 9 and 10, and success criterion 2.

The rest of the e2e suite still runs in light mode, the default, and must pass unchanged apart from Risk 9.
