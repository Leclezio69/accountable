import { day, expect, test } from './fixtures';

const money = (text: string | null) => Number((text ?? '').replace(/[$,]/g, ''));

test("the open pipeline and expected revenue match the board's header", async ({ page }) => {
  await page.goto('/pipeline');
  const boardValue = await page.getByTestId('board-value').textContent();
  const boardExpected = await page.getByTestId('board-expected').textContent();
  const boardCount = await page.getByTestId('board-count').textContent();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('open-pipeline')).toHaveText(boardValue ?? '');
  await expect(page.getByTestId('expected-revenue')).toHaveText(boardExpected ?? '');
  await expect(page.getByRole('region', { name: 'Open pipeline' })).toContainText(`${boardCount} open deals`);
});

test('winning a deal raises Won this month and shows in recent activity', async ({ page, api }) => {
  const org = await api.organization();
  const contact = await api.contact({ organization_id: org.id });
  const deal = await api.deal(org.id, { stage: 'negotiation', value: 12_500, main_contact_id: contact.id });
  await page.goto('/');
  const before = money(await page.getByTestId('won-this-month').textContent());

  await api.move(deal.id, 'won');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Deals' }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();

  await expect(page.getByTestId('won-this-month')).toHaveText(`$${(before + 12_500).toLocaleString('en-US')}`);
  const recent = page.getByRole('list', { name: 'Recent activity' });
  await expect(
    recent.getByRole('listitem').filter({ hasText: 'Moved from Negotiation to Won' }).filter({ hasText: deal.name }),
  ).toBeVisible();
  await expect(
    recent.getByRole('listitem').filter({ hasText: `Became a customer when ${deal.name} was won` }),
  ).toBeVisible();
  await recent.getByRole('link', { name: deal.name }).first().click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
});

test('a new follow-up due today raises the count', async ({ page, api }) => {
  await page.goto('/');
  const before = Number((await page.getByTestId('due-today').textContent())?.split(' ')[0]);
  const contact = await api.contact();
  await api.activity({ contact_id: contact.id, follow_up_date: day(0) });
  await page.reload();
  await expect(page.getByTestId('due-today')).toHaveText(`${before + 1} more due today`);
});

test('the line chart, bar chart, stage bar and funnel are all drawn', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.accent')).toHaveText(
    new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  );
  const revenue = page.getByTestId('revenue-chart');
  await expect(revenue.locator('.recharts-line-curve')).toHaveCount(1);
  await expect(revenue.locator('.recharts-line-dot, .recharts-dot')).toHaveCount(12);
  await expect(revenue.locator('.recharts-cartesian-axis-tick')).not.toHaveCount(0);
  await expect(
    page.getByTestId('won-chart').locator('.recharts-bar-rectangle path, path.recharts-rectangle'),
  ).not.toHaveCount(0);
  await expect(page.getByTestId('stage-bar').locator('div')).toHaveCount(4);
  await expect(page.getByTestId('funnel-chart').locator('.recharts-funnel-trapezoid')).toHaveCount(5);
  await expect(page.getByTestId('funnel-chart').getByRole('listitem')).toHaveText([
    /^New/,
    /^Qualified/,
    /^Proposal/,
    /^Negotiation/,
    /^Won/,
  ]);
  for (const testId of ['revenue-chart', 'won-chart', 'funnel-chart']) {
    const box = await page.getByTestId(testId).boundingBox();
    expect(box?.height, testId).toBeGreaterThan(250);
  }
});

test('the overdue follow-ups tile turns to the alert colour', async ({ page }) => {
  await page.goto('/');
  const tile = page.getByRole('region', { name: 'Overdue follow-ups' });
  const count = Number(await page.getByTestId('overdue-count').textContent());
  expect(count).toBeGreaterThan(0);
  await expect(tile.locator('[data-testid="overdue-count"]').locator('..')).toHaveCSS('color', 'rgb(196, 58, 91)');
});

test.describe("the dashboard when the server can't be reached", () => {
  test.use({ allowedConsoleError: /ERR_CONNECTION_REFUSED/ });

  test('keeps the last figures on screen and says they may be out of date', async ({ page }) => {
    await page.goto('/');
    const figure = await page.getByTestId('open-pipeline').textContent();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Deals' }).click();
    await expect(page.getByRole('heading', { name: 'Deals' })).toBeVisible();
    // From here on every request fails, as if the server had stopped.
    await page.route('**/api/**', (route) => route.abort('connectionrefused'));

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByText("Couldn't load the latest data, so this page may be out of date.")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId('open-pipeline')).toHaveText(figure ?? '');
  });
});
