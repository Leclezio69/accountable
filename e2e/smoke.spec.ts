import type { Page } from '@playwright/test';
import { expect, test, type Api } from './fixtures';

const SECTIONS = [
  { link: 'Dashboard', path: '/', heading: 'Dashboard' },
  { link: 'Organizations', path: '/organizations', heading: 'Organizations' },
  { link: 'Contacts', path: '/contacts', heading: 'Contacts' },
  { link: 'Deals', path: '/deals', heading: 'Deals' },
  { link: 'Pipeline', path: '/pipeline', heading: 'Pipeline' },
];

/** Every page: the five sections and a record page of each kind, using the first record of each. */
async function everyPage(api: Api): Promise<string[]> {
  const [organization] = await api.get('/organizations');
  const [contact] = await api.get('/contacts');
  const [deal] = await api.get('/deals');
  return [
    ...SECTIONS.map((s) => s.path),
    `/organizations/${organization.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ];
}

async function settle(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/^Loading/)).toHaveCount(0);
}

/**
 * A11Y-2: each field has a visible label, and each button has a name a screen reader reads out. A search box
 * counts its visible placeholder and icon as its label; its full name is in a screen-reader label.
 */
async function labelProblems(page: Page): Promise<string[]> {
  // Playwright sends this function to the browser on its own, so its helpers have to be defined inside it.
  return page.evaluate(() => {
    type FormField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

    const visible = (el: Element) => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && !el.closest('.sr-only');
    };

    const hasVisibleLabel = (field: FormField) => {
      const labels = [...(field.labels ?? [])];
      const named = field.getAttribute('aria-label') || labels.some((label) => label.textContent?.trim());
      const shownLabel = labels.some((label) => visible(label) && label.innerText.trim().length > 0);
      const searchWithPlaceholder = field.type === 'search' && Boolean((field as HTMLInputElement).placeholder);
      return Boolean(named) && (shownLabel || searchWithPlaceholder);
    };

    const buttonName = (button: Element) => {
      const labelledBy = button.getAttribute('aria-labelledby');
      return (
        button.getAttribute('aria-label') ||
        (labelledBy && document.getElementById(labelledBy)?.textContent) ||
        button.textContent?.trim() ||
        button.getAttribute('title')
      );
    };

    const fields = [...document.querySelectorAll<FormField>('input, select, textarea')].filter(
      (field) => field.type !== 'hidden' && visible(field),
    );
    const buttons = [...document.querySelectorAll('button, [role="button"]')].filter(visible);
    return [
      ...fields
        .filter((field) => !hasVisibleLabel(field))
        .map((field) => `field without a visible label: ${field.outerHTML.slice(0, 120)}`),
      ...buttons
        .filter((button) => !buttonName(button))
        .map((button) => `button without a name: ${button.outerHTML.slice(0, 120)}`),
    ];
  });
}

test('the app opens on the Dashboard, and each sidebar link opens its section and marks it as current', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link')).toHaveText(SECTIONS.map((s) => s.link));
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');

  for (const section of [...SECTIONS.slice(1), SECTIONS[0]]) {
    await nav.getByRole('link', { name: section.link }).click();
    await expect(page).toHaveURL(new RegExp(`${section.path === '/' ? '/' : section.path}$`));
    await expect(page.getByRole('heading', { level: 1, name: section.heading })).toBeVisible();
    await expect(nav.locator('[aria-current="page"]')).toHaveText(section.link);
  }
});

test('every page, including a record page of each kind, loads without console errors', async ({ page, api }) => {
  for (const path of await everyPage(api)) {
    await page.goto(path);
    await settle(page);
  }
  const [organization] = await api.get('/organizations');
  await page.goto(`/organizations/${organization.id}`);
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first()).toBeVisible();
  // Each record page links to the others, so the section stays marked while a record is open.
  await expect(page.getByRole('navigation', { name: 'Main' }).locator('[aria-current="page"]')).toHaveText(
    'Organizations',
  );
});

test.describe('a link to a missing record', () => {
  // The API's 404 answer shows in Chrome's console.
  test.use({ allowedConsoleError: /status of 404/ });

  for (const [path, list] of [
    ['/organizations/999999', 'organizations'],
    ['/contacts/999999', 'contacts'],
    ['/deals/999999', 'deals'],
  ]) {
    test(`${path} shows "not found" with a way back`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
      await page.getByRole('link', { name: `Back to ${list}` }).click();
      await expect(page).toHaveURL(new RegExp(`/${list}$`));
    });
  }

  test('an address that is not a record id shows "not found" too', async ({ page }) => {
    await page.goto('/deals/abc');
    await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
  });
});

test("in each of the three tables, a record's name is a link to its page", async ({ page }) => {
  for (const list of ['/organizations', '/contacts', '/deals']) {
    await page.goto(list);
    const firstName = page.locator('tbody tr').first().locator('td').first().getByRole('link');
    const name = (await firstName.textContent()) ?? '';
    await firstName.click();
    await expect(page).toHaveURL(new RegExp(`${list}/\\d+$`));
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  }
});

test('every page and every form dialog has visible labels and named buttons', async ({ page, api }) => {
  for (const path of await everyPage(api)) {
    await page.goto(path);
    await settle(page);
    expect(await labelProblems(page), path).toEqual([]);
  }

  const dialogs: [string, string][] = [
    ['/organizations', 'Add organization'],
    ['/contacts', 'Add contact'],
    ['/deals', 'Add deal'],
    ['/pipeline', 'Add deal in Won'],
  ];
  for (const [path, button] of dialogs) {
    await page.goto(path);
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await labelProblems(page), `${path}: ${button}`).toEqual([]);
    await page.keyboard.press('Escape');
  }

  const [organization] = await api.get('/organizations');
  await page.goto('/organizations');
  await page.getByRole('button', { name: `Edit ${organization.name}` }).click();
  expect(await labelProblems(page), 'Edit organization').toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: `Delete ${organization.name}` }).click();
  await expect(page.getByRole('alertdialog')).toContainText('This also deletes');
  expect(await labelProblems(page), 'Delete organization').toEqual([]);
  await page.keyboard.press('Escape');

  const contact = await api.contact();
  const activity = await api.activity({ contact_id: contact.id, follow_up_date: '2026-12-01' });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: `Edit activity: ${activity.description}` }).click();
  await expect(page.getByRole('dialog', { name: 'Edit activity' })).toBeVisible();
  expect(await labelProblems(page), 'Edit activity').toEqual([]);
});

test('with every request outside this computer blocked, every page loads and the three fonts are in use', async ({
  page,
  api,
}) => {
  const outside: string[] = [];
  await page.route('**/*', (route) => {
    const { hostname } = new URL(route.request().url());
    if (hostname === 'localhost' || hostname === '127.0.0.1') return route.fallback();
    outside.push(route.request().url());
    return route.abort('internetdisconnected');
  });

  for (const path of await everyPage(api)) {
    await page.goto(path);
    await settle(page);
  }

  await page.goto('/');
  await settle(page);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [
      ...new Set(
        [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family.replace(/["']/g, '')),
      ),
    ];
  });
  expect(loaded).toEqual(expect.arrayContaining(['Instrument Sans', 'Instrument Serif', 'JetBrains Mono']));
  const used = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    accent: getComputedStyle(document.querySelector('.accent')!).fontFamily,
    figure: getComputedStyle(document.querySelector('[data-testid="open-pipeline"]')!).fontFamily,
  }));
  expect(used.body).toMatch(/^"?Instrument Sans/);
  expect(used.accent).toMatch(/^"?Instrument Serif/);
  expect(used.figure).toMatch(/^"?JetBrains Mono/);
  expect(outside).toEqual([]);
});
