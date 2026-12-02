import { day, expect, firstColumn, search, test, unique } from './fixtures';

test('add a deal and see its probability filled in', async ({ page, api }) => {
  const org = await api.organization();
  const name = unique('Warehouse pilot');
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Organization').selectOption(String(org.id));
  await dialog.getByLabel('Stage').selectOption('proposal');
  await expect(dialog.getByLabel('Probability of close (%)')).toHaveValue('50');
  await dialog.getByLabel('Value (US dollars)').fill('42000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();

  await search(page, name);
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toContainText('Proposal');
  await expect(row).toContainText('$42,000');
  await expect(row).toContainText('50%');
  await expect(row).toContainText('$21,000');
});

test('search finds a deal by its organization and its main contact', async ({ page, api }) => {
  const org = await api.organization({ name: unique('Findable Org') });
  const contact = await api.contact({ organization_id: org.id, name: unique('Findable Person') });
  const deal = await api.deal(org.id, { main_contact_id: contact.id });
  await page.goto('/deals');
  await search(page, org.name);
  expect(await firstColumn(page)).toEqual([deal.name]);
  await search(page, contact.name.toUpperCase());
  expect(await firstColumn(page)).toEqual([deal.name]);
});

test('a late deal stands out in the table and on its page', async ({ page, api }) => {
  const org = await api.organization();
  const late = await api.deal(org.id, { stage: 'negotiation', close_date: day(-3) });
  const onTime = await api.deal(org.id, { stage: 'negotiation', close_date: day(0) });
  const wonLongAgo = await api.deal(org.id, { stage: 'won', close_date: day(-40) });

  await page.goto('/deals');
  await search(page, late.name);
  await expect(page.getByRole('row', { name: new RegExp(late.name) }).getByText('Late', { exact: true })).toBeVisible();
  for (const deal of [onTime, wonLongAgo]) {
    await search(page, deal.name);
    await expect(page.getByRole('row', { name: new RegExp(deal.name) }).getByText('Late', { exact: true })).toHaveCount(
      0,
    );
  }

  await page.goto(`/deals/${late.id}`);
  await expect(page.locator('.record-header').getByText('Late', { exact: true })).toBeVisible();
  const closeDate = page.locator('.record-header .facts').getByRole('definition').last();
  await expect(closeDate).toHaveCSS('color', 'rgb(196, 58, 91)');
});

test('changing the stage from the edit form updates the probability in the list', async ({ page, api }) => {
  const org = await api.organization();
  const deal = await api.deal(org.id, { stage: 'qualified' });
  await page.goto('/deals');
  await search(page, deal.name);
  await page.getByRole('button', { name: `Edit ${deal.name}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit deal' });
  await dialog.getByLabel('Stage').selectOption('negotiation');
  await expect(dialog.getByLabel('Probability of close (%)')).toHaveValue('75');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  const row = page.getByRole('row', { name: new RegExp(deal.name) });
  await expect(row).toContainText('Negotiation');
  await expect(row).toContainText('75%');

  const timeline = await api.get(`/deals/${deal.id}/timeline`);
  expect(timeline.map((e: { description: string }) => e.description)).toEqual(['Moved from Qualified to Negotiation']);
});

test.describe('a save that fails', () => {
  // The held-back save and the refused connection both show in Chrome's console.
  test.use({ allowedConsoleError: /status of 500|ERR_CONNECTION_REFUSED/ });

  test('keeps the form open with a plain message, and the table shows the deal as it was', async ({ page, api }) => {
    const org = await api.organization();
    const deal = await api.deal(org.id, { value: 12_000 });
    await page.route(`**/api/deals/${deal.id}`, (route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({
            status: 500,
            json: { message: "Something went wrong on the server, so the change wasn't saved." },
          })
        : route.fallback(),
    );
    await page.goto('/deals');
    await search(page, deal.name);
    await page.getByRole('button', { name: `Edit ${deal.name}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit deal' });
    await dialog.getByLabel('Value (US dollars)').fill('99000');
    await dialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(dialog.getByRole('alert')).toHaveText(
      "Something went wrong on the server, so the change wasn't saved.",
    );
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('row', { name: new RegExp(deal.name) })).toContainText('$12,000');
  });

  test("says so when the server can't be reached", async ({ page, api }) => {
    const org = await api.organization();
    const deal = await api.deal(org.id);
    await page.goto('/deals');
    await page.route(`**/api/deals/${deal.id}`, (route) => route.abort('connectionrefused'));
    await search(page, deal.name);
    await page.getByRole('button', { name: `Edit ${deal.name}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit deal' });
    await dialog.getByLabel('Name').fill('Renamed');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByRole('alert')).toContainText("Can't reach Accountable's server");
  });
});

test('delete a deal', async ({ page, api }) => {
  const org = await api.organization();
  const deal = await api.deal(org.id);
  await api.activity({ deal_id: deal.id });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete deal' });
  await expect(confirm).toContainText(`${deal.name} will be deleted. This also deletes 1 activity.`);
  await confirm.getByRole('button', { name: 'Delete deal' }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await search(page, deal.name);
  await expect(page.getByText(`No matches for '${deal.name}'`)).toBeVisible();
});
