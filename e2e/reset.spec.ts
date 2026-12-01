import { expect, runSeed, search, test } from './fixtures';

test('running the seed while the app runs brings back the sample data after a reload', async ({ page, api }) => {
  const added = await api.organization();
  const seeded = (await api.get('/organizations')).find((o: { name: string }) => o.name === 'Brightpath Logistics');
  await api.deal(seeded.id, { stage: 'won', value: 150_000 });
  await page.goto('/organizations');
  await search(page, added.name);
  await expect(page.getByRole('link', { name: added.name })).toBeVisible();

  runSeed();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Organizations');
  await expect(page.locator('h1 + span')).toHaveText('15');
  await search(page, added.name);
  await expect(page.getByText(`No matches for '${added.name}'`)).toBeVisible();

  // The sample data is dated from today, so it has late deals and overdue follow-ups whatever the day.
  await page.goto('/');
  await expect(page.getByTestId('open-pipeline')).toHaveText('$1,030,500');
  await expect(page.getByTestId('won-this-month')).toHaveText('$31,500');
  expect(Number(await page.getByTestId('overdue-count').textContent())).toBeGreaterThanOrEqual(4);
  await expect(page.getByTestId('due-today')).toHaveText('2 more due today');
  const deals: { late: boolean }[] = await api.get('/deals');
  expect(deals.filter((d) => d.late).length).toBeGreaterThanOrEqual(3);
});
