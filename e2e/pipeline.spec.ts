import type { Page } from '@playwright/test';
import { day, drag, expect, search, test, unique } from './fixtures';

const card = (page: Page, id: number) => page.locator(`[data-deal-id="${id}"]`);
const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const cards = (page: Page, name: string) => page.getByRole('list', { name: `${name} deals` });
const money = (text: string | null) => Number((text ?? '').replace(/[$,]/g, ''));

/** The ids of the given deals in a column, in board order. */
async function orderIn(page: Page, name: string, ids: number[]): Promise<number[]> {
  const shown = await cards(page, name)
    .locator('[data-deal-id]')
    .evaluateAll((items) => items.map((item) => Number(item.getAttribute('data-deal-id'))));
  return shown.filter((id) => ids.includes(id));
}

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

test('dragging a card to another column changes its stage and probability, and the Deals list shows both', async ({
  page,
  api,
}) => {
  const org = await api.organization();
  const deal = await api.deal(org.id, { stage: 'qualified', value: 33_000 });
  await page.goto('/pipeline');
  await expect(card(page, deal.id)).toContainText('25%');

  await drag(page, card(page, deal.id), cards(page, 'Negotiation'));
  await expect(cards(page, 'Negotiation').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  await expect(card(page, deal.id)).toContainText('75%');
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe('negotiation');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Deals' }).click();
  await search(page, deal.name);
  const row = page.getByRole('row', { name: new RegExp(deal.name) });
  await expect(row).toContainText('Negotiation');
  await expect(row).toContainText('75%');
});

test("the board's and the columns' totals change while the save is still held back", async ({ page, api }) => {
  const org = await api.organization();
  const deal = await api.deal(org.id, { stage: 'proposal', value: 20_500 });
  const deals: { stage: string; value: number; probability: number }[] = await api.get('/deals');
  const open = deals.filter((d) => ['new', 'qualified', 'proposal', 'negotiation'].includes(d.stage));
  const weighted = open.reduce((sum, d) => sum + d.value * d.probability, 0);
  const expectedAfter = Math.floor((weighted + 20_500 * (75 - 50) + 50) / 100);

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/deals/*/move', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/pipeline');
  const proposalBefore = money(await column(page, 'Proposal').getByTestId('column-value').textContent());
  const negotiationBefore = money(await column(page, 'Negotiation').getByTestId('column-value').textContent());
  const boardBefore = money(await page.getByTestId('board-value').textContent());

  await drag(page, card(page, deal.id), cards(page, 'Negotiation'));

  // The save hasn't been answered yet, and the figures have already changed.
  await expect(column(page, 'Proposal').getByTestId('column-value')).toHaveText(
    `$${(proposalBefore - 20_500).toLocaleString('en-US')}`,
  );
  await expect(column(page, 'Negotiation').getByTestId('column-value')).toHaveText(
    `$${(negotiationBefore + 20_500).toLocaleString('en-US')}`,
  );
  await expect(page.getByTestId('board-expected')).toHaveText(`$${expectedAfter.toLocaleString('en-US')}`);
  await expect(page.getByTestId('board-value')).toHaveText(`$${boardBefore.toLocaleString('en-US')}`);
  expect((await api.get(`/deals/${deal.id}`)).stage).toBe('proposal');

  release();
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe('negotiation');
  await expect(page.getByTestId('board-expected')).toHaveText(`$${expectedAfter.toLocaleString('en-US')}`);
});

test('a card moved up and down within its column keeps its place after a reload', async ({ page, api }) => {
  const org = await api.organization();
  const a = await api.deal(org.id, { stage: 'proposal' });
  const b = await api.deal(org.id, { stage: 'proposal' });
  const c = await api.deal(org.id, { stage: 'proposal' });
  const ids = [a.id, b.id, c.id];
  await page.goto('/pipeline');
  expect(await orderIn(page, 'Proposal', ids)).toEqual([c.id, b.id, a.id]);

  // Up: a goes above c, the top card.
  await drag(page, card(page, a.id), card(page, c.id), 'top');
  await expect.poll(() => orderIn(page, 'Proposal', ids)).toEqual([a.id, c.id, b.id]);
  await expect.poll(async () => (await api.get(`/deals/${a.id}`)).position).toBe(0);
  await page.reload();
  await expect.poll(() => orderIn(page, 'Proposal', ids)).toEqual([a.id, c.id, b.id]);

  // Down: a goes below b.
  await drag(page, card(page, a.id), card(page, b.id), 'bottom');
  await expect.poll(() => orderIn(page, 'Proposal', ids)).toEqual([c.id, b.id, a.id]);
  await expect.poll(async () => (await api.get(`/deals/${a.id}`)).position).toBe(2);
  await page.reload();
  await expect.poll(() => orderIn(page, 'Proposal', ids)).toEqual([c.id, b.id, a.id]);
  expect((await api.get(`/deals/${a.id}`)).stage).toBe('proposal');
});

test('dragging a deal to Won sets its close date to today and makes its main contact a customer, and it can go back', async ({
  page,
  api,
}) => {
  const org = await api.organization();
  const contact = await api.contact({ organization_id: org.id, status: 'lead' });
  const deal = await api.deal(org.id, { stage: 'negotiation', main_contact_id: contact.id, close_date: day(-10) });
  await page.goto('/pipeline');
  await expect(card(page, deal.id)).toContainText('Late');

  await drag(page, card(page, deal.id), cards(page, 'Won'));
  await expect(cards(page, 'Won').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  await expect(card(page, deal.id)).toContainText(longDate(day(0)));
  await expect(card(page, deal.id)).toContainText('100%');
  await expect(card(page, deal.id)).not.toContainText('Late');
  await expect.poll(async () => (await api.get(`/contacts/${contact.id}`)).status).toBe('customer');
  expect((await api.get(`/deals/${deal.id}`)).close_date).toBe(day(0));

  await drag(page, card(page, deal.id), cards(page, 'Proposal'));
  await expect(cards(page, 'Proposal').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe('proposal');
  const reopened = await api.get(`/deals/${deal.id}`);
  expect(reopened.close_date).toBe(day(0));
  expect(reopened.probability).toBe(50);
  expect((await api.get(`/contacts/${contact.id}`)).status).toBe('customer');
});

test('Add deal in a column puts the new deal at the top, at that stage', async ({ page, api }) => {
  const org = await api.organization();
  const name = unique('Column deal');
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add deal in Proposal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dialog.getByLabel('Stage')).toHaveValue('proposal');
  await expect(dialog.getByLabel('Probability of close (%)')).toHaveValue('50');
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Organization').selectOption(String(org.id));
  await dialog.getByLabel('Value (US dollars)').fill('27000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  await expect(cards(page, 'Proposal').locator('li').first()).toContainText(name);
});

test('a short click on a card opens the deal', async ({ page, api }) => {
  const org = await api.organization();
  const deal = await api.deal(org.id, { stage: 'new' });
  await page.goto('/pipeline');
  await card(page, deal.id)
    .getByText(deal.organization_name as string)
    .click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible();

  await page.goBack();
  await card(page, deal.id).getByRole('link', { name: deal.name }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
});

test.describe('a move that fails to save', () => {
  test.use({ allowedConsoleError: /status of 500/ });

  test('puts the card back and says so', async ({ page, api }) => {
    const org = await api.organization();
    const deal = await api.deal(org.id, { stage: 'new', value: 14_000 });
    await page.route('**/api/deals/*/move', (route) =>
      route.fulfill({
        status: 500,
        json: { message: "Something went wrong on the server, so the change wasn't saved." },
      }),
    );
    await page.goto('/pipeline');
    const newBefore = await column(page, 'New').getByTestId('column-value').textContent();

    await drag(page, card(page, deal.id), cards(page, 'Proposal'));

    await expect(page.getByText(`Couldn't move ${deal.name}, so it's back where it was.`)).toBeVisible();
    await expect(cards(page, 'New').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
    await expect(card(page, deal.id)).toContainText('10%');
    await expect(column(page, 'New').getByTestId('column-value')).toHaveText(newBefore ?? '');
    expect((await api.get(`/deals/${deal.id}`)).stage).toBe('new');
  });
});

test.describe("a move when the server can't be reached", () => {
  test.use({ allowedConsoleError: /ERR_CONNECTION_REFUSED/ });

  test('puts the card back and keeps the board on screen', async ({ page, api }) => {
    const org = await api.organization();
    const deal = await api.deal(org.id, { stage: 'new' });
    await page.goto('/pipeline');
    await expect(card(page, deal.id)).toBeVisible();
    // From here on every request fails, as if the server had stopped.
    let listRequests = 0;
    await page.route('**/api/**', (route) => {
      if (new URL(route.request().url()).pathname === '/api/deals') listRequests += 1;
      return route.abort('connectionrefused');
    });

    await drag(page, card(page, deal.id), cards(page, 'Proposal'));
    await expect(page.getByText(`Couldn't move ${deal.name}, so it's back where it was.`)).toBeVisible();
    // The refresh after the failed move is tried three times, about 3 seconds apart in all, then gives up.
    await expect.poll(() => listRequests, { timeout: 10_000 }).toBe(3);
    await expect(page.getByText("Couldn't load the latest data, so this page may be out of date.")).toBeVisible();
    await expect(cards(page, 'New').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  });
});
