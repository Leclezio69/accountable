import type { Page } from '@playwright/test';
import { drag, expect, test } from './fixtures';

// Each test starts in a fresh browser, so nothing is stored and the app opens in light mode.
const LIGHT_PAGE = 'rgb(240, 244, 245)';
const DARK_PAGE = 'rgb(4, 35, 46)';
const BLACK = 'rgb(0, 0, 0)';
const RAISED = 'rgb(16, 47, 58)';
const MIDNIGHT = 'rgb(7, 59, 76)';
const SEA_MIST = 'rgb(205, 216, 219)';

const SECTIONS = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'];

const modeToggle = (page: Page) => page.getByRole('button', { name: 'Dark mode' });

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(modeToggle(page)).toHaveAttribute('aria-pressed', String(mode === 'dark'));
  await expect(page.locator('body')).toHaveCSS('background-color', mode === 'dark' ? DARK_PAGE : LIGHT_PAGE);
}

async function settle(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/^Loading/)).toHaveCount(0);
}

/** The toggle is the last thing on the right of the row that holds the page title (spec 2.6). */
async function expectToggleEndsTitleRow(page: Page) {
  const placement = await modeToggle(page).evaluate((toggle) => {
    const title = document.querySelector('h1')!;
    let row = toggle.parentElement!;
    while (!row.contains(title)) row = row.parentElement!;
    const rowEnd = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight);
    const box = toggle.getBoundingClientRect();
    const titleBox = title.getBoundingClientRect();
    return {
      gapToRowEnd: Math.round(rowEnd - box.right),
      besideTitle: box.left > titleBox.right && box.top < titleBox.bottom && box.bottom > titleBox.top,
    };
  });
  expect(placement).toEqual({ gapToRowEnd: 0, besideTitle: true });
}

test('the app opens in light mode', async ({ page }) => {
  await page.goto('/');
  await expectMode(page, 'light');
  await expect(page.locator('html')).not.toHaveAttribute('data-mode', 'dark');
});

test('the toggle switches to dark mode, keeping the sidebar, primary buttons and Won column Midnight where they should be', async ({
  page,
}) => {
  await page.goto('/');
  await modeToggle(page).click();
  await expectMode(page, 'dark');
  await expect(page.getByRole('region', { name: 'Revenue won' })).toHaveCSS('background-color', BLACK);
  await expect(page.getByRole('complementary')).toHaveCSS('background-color', MIDNIGHT);

  await page.getByRole('link', { name: 'Organizations' }).click();
  await expect(page.getByRole('button', { name: 'Add organization' })).toHaveCSS('color', MIDNIGHT);

  // Concern 9: Won takes a Sea Mist fill with Midnight text in dark mode.
  await page.getByRole('link', { name: 'Pipeline' }).click();
  const wonHeader = page.getByRole('region', { name: 'Won', exact: true }).locator('header');
  await expect(wonHeader).toHaveCSS('background-color', SEA_MIST);
  await expect(wonHeader).toHaveCSS('color', MIDNIGHT);
});

test('dark mode is remembered after a reload', async ({ page }) => {
  await page.goto('/');
  await modeToggle(page).click();
  await page.reload();
  await expectMode(page, 'dark');
});

test('a reload opens straight in dark mode, before the app has run', async ({ page }) => {
  await page.goto('/');
  await modeToggle(page).click();
  // An empty app script leaves only index.html and its stylesheets to set the colours of the first paint.
  await page.route('**/src/main.tsx', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.reload();
  await expect(page.locator('#root')).toBeEmpty();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE);
});

test('every section and record page stays dark, with the toggle at the end of the title row', async ({ page, api }) => {
  const [organization] = await api.get('/organizations');
  const [contact] = await api.get('/contacts');
  const [deal] = await api.get('/deals');
  await page.goto('/');
  await modeToggle(page).click();

  for (const section of SECTIONS) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: section }).click();
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible();
    await settle(page);
    await expectMode(page, 'dark');
    await expectToggleEndsTitleRow(page);
  }
  for (const path of [`/organizations/${organization.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`]) {
    await page.goto(path);
    await settle(page);
    await expectMode(page, 'dark');
    await expectToggleEndsTitleRow(page);
  }
});

test.describe('a link to a missing record', () => {
  // The API's 404 answer shows in Chrome's console.
  test.use({ allowedConsoleError: /status of 404/ });

  test('"not found" has the toggle at the end of its title row, and stays dark', async ({ page }) => {
    await page.goto('/');
    await modeToggle(page).click();
    await page.goto('/deals/999999');
    await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
    await expectMode(page, 'dark');
    await expectToggleEndsTitleRow(page);
  });
});

test('dialogs, chart tooltips and the browser’s own controls follow dark mode', async ({ page }) => {
  await page.goto('/');
  await modeToggle(page).click();

  const chart = page.getByTestId('revenue-chart');
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  const tooltip = chart.locator('.recharts-default-tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveCSS('background-color', RAISED);
  await expect(tooltip).toHaveCSS('color', SEA_MIST);

  await page.getByRole('link', { name: 'Organizations' }).click();
  await page.getByRole('button', { name: 'Add organization' }).click();
  await expect(page.getByRole('dialog', { name: 'Add organization' })).toHaveCSS('background-color', RAISED);
  await page.keyboard.press('Escape');

  // color-scheme makes Chrome draw its own date picker and drop-down lists dark (UI-6).
  await page.getByRole('link', { name: 'Deals' }).click();
  await page.getByRole('button', { name: 'Add deal' }).click();
  const form = page.getByRole('dialog', { name: 'Add deal' });
  await expect(form.getByLabel(/^Close date/)).toHaveCSS('color-scheme', 'dark');
  await expect(form.getByLabel(/^Stage/)).toHaveCSS('color-scheme', 'dark');
});

test.describe('a message about a failed save', () => {
  test.use({ allowedConsoleError: /status of 500/ });

  test('sits on the raised surface with Sea Mist text', async ({ page, api }) => {
    const org = await api.organization();
    const deal = await api.deal(org.id, { stage: 'new' });
    await page.route('**/api/deals/*/move', (route) =>
      route.fulfill({
        status: 500,
        json: { message: "Something went wrong on the server, so the change wasn't saved." },
      }),
    );
    await page.goto('/pipeline');
    await modeToggle(page).click();

    await drag(page, page.locator(`[data-deal-id="${deal.id}"]`), page.getByRole('list', { name: 'Proposal deals' }));

    const message = page.locator('[data-sonner-toast]').filter({ hasText: `Couldn't move ${deal.name}` });
    await expect(message).toBeVisible();
    await expect(message).toHaveCSS('background-color', RAISED);
    await expect(message).toHaveCSS('color', SEA_MIST);
  });
});

test('a second click switches back to light mode, and that is remembered too', async ({ page }) => {
  await page.goto('/');
  await modeToggle(page).click();
  await expectMode(page, 'dark');
  await modeToggle(page).click();
  await expectMode(page, 'light');

  await page.reload();
  await expectMode(page, 'light');
  expect(await page.evaluate(() => localStorage.getItem('accountable-mode'))).toBe('light');
});

test('anything other than light or dark in storage opens in light mode', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('accountable-mode', 'midnight'));
  await page.reload();
  await expectMode(page, 'light');
});

test('Tab reaches the toggle with focus visible, and Enter switches the mode', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const toggle = modeToggle(page);
  for (let presses = 0; presses < 20 && !(await toggle.evaluate((el) => el === document.activeElement)); presses++) {
    await page.keyboard.press('Tab');
  }
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS('outline-style', 'solid');
  await expect(toggle).toHaveCSS('outline-color', 'rgb(17, 138, 178)');

  await page.keyboard.press('Enter');
  await expectMode(page, 'dark');
  await expect(toggle).toBeFocused();
});
