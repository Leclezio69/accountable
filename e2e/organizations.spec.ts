import { expect, firstColumn, search, test, unique } from './fixtures';

test('add, search, sort, edit and delete an organization', async ({ page, api }) => {
  const name = unique('Acme Aerospace');
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Website').fill('acme-aerospace.example');
  await dialog.getByLabel('Industry').fill('Aerospace');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog).toBeHidden();

  await search(page, name.toLowerCase().slice(2));
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await expect(row.getByRole('link', { name: 'acme-aerospace.example' })).toHaveAttribute(
    'href',
    'https://acme-aerospace.example',
  );

  // Sorting: ascending first, then descending.
  await search(page, '');
  const nameHeader = page.getByRole('columnheader', { name: 'Name' });
  await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
  const ascending = await firstColumn(page);
  expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
  await nameHeader.getByRole('button').click();
  await expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
  const descending = await firstColumn(page);
  expect(descending).toEqual([...descending].sort((a, b) => b.localeCompare(a, 'en', { sensitivity: 'base' })));

  // Edit.
  await search(page, name);
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  const edit = page.getByRole('dialog', { name: 'Edit organization' });
  await expect(edit.getByLabel('Name')).toHaveValue(name);
  await edit.getByLabel('Industry').fill('Space hardware');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('Space hardware');

  // Delete, after the confirmation gives its counts.
  const org = (await api.get('/organizations')).find((o: { name: string }) => o.name === name);
  const contact = await api.contact({ organization_id: org.id });
  const deal = await api.deal(org.id, { main_contact_id: contact.id });
  await api.activity({ contact_id: contact.id });
  await api.activity({ deal_id: deal.id });
  await api.activity({ deal_id: deal.id });
  await page.reload();
  await search(page, name);
  await page.getByRole('button', { name: `Delete ${name}` }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete organization' });
  await expect(confirm).toContainText(`${name} will be deleted. This also deletes 1 contact, 1 deal and 3 activities.`);
  await confirm.getByRole('button', { name: 'Delete organization' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(`No matches for '${name}'`)).toBeVisible();
  expect((await api.get('/contacts')).some((c: { id: number }) => c.id === contact.id)).toBe(false);
});

test('Cancel in the delete confirmation changes nothing', async ({ page, api }) => {
  const org = await api.organization();
  await page.goto('/organizations');
  await search(page, org.name);
  await page.getByRole('button', { name: `Delete ${org.name}` }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Nothing else is deleted.');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('row', { name: new RegExp(org.name) })).toBeVisible();
});

test('search finds an organization by its industry and its website', async ({ page, api }) => {
  const industry = unique('Industry');
  const domain = unique('site').replace(' ', '-').toLowerCase();
  const byIndustry = await api.organization({ industry });
  const byWebsite = await api.organization({ website: `${domain}.example` });
  await page.goto('/organizations');

  await search(page, industry.toUpperCase());
  expect(await firstColumn(page)).toEqual([byIndustry.name]);

  await search(page, domain);
  expect(await firstColumn(page)).toEqual([byWebsite.name]);
});

test('changes are still there after a reload', async ({ page }) => {
  const name = unique('Kept Co');
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill(name);
  await page.getByRole('dialog').getByLabel('Notes').fill('Prefers calls in the morning');
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.reload();
  await search(page, name);
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Prefers calls in the morning')).toBeVisible();
});

test("the organization's page shows its contacts, its deals and one timeline", async ({ page, api }) => {
  const org = await api.organization({ website: 'linked-co.example', industry: 'Retail' });
  const contact = await api.contact({ organization_id: org.id, status: 'qualified' });
  const deal = await api.deal(org.id, { stage: 'proposal', value: 42_500, close_date: '2027-03-04' });
  const onContact = await api.activity({ contact_id: contact.id, occurred_at: '2026-01-02T15:00:00Z' });
  const onDeal = await api.activity({ deal_id: deal.id, occurred_at: '2026-01-03T15:00:00Z' });

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'linked-co.example' })).toHaveAttribute(
    'href',
    'https://linked-co.example',
  );

  const contacts = page.getByRole('region', { name: 'Contacts' });
  await expect(contacts.getByRole('link', { name: contact.name })).toBeVisible();
  await expect(contacts).toContainText('Qualified');

  const deals = page.getByRole('region', { name: 'Deals' });
  await expect(deals.getByRole('link', { name: deal.name })).toBeVisible();
  await expect(deals).toContainText('Proposal');
  await expect(deals).toContainText('$42,500');
  await expect(deals).toContainText('Mar 4, 2027');

  const timeline = page.getByRole('list', { name: 'Timeline' });
  await expect(timeline.getByRole('listitem')).toHaveCount(2);
  await expect(timeline.getByRole('listitem').nth(0)).toContainText(onDeal.description);
  await expect(timeline.getByRole('listitem').nth(0)).toContainText(`on ${deal.name}`);
  await expect(timeline.getByRole('listitem').nth(1)).toContainText(onContact.description);
  await expect(timeline.getByRole('listitem').nth(1)).toContainText(`with ${contact.name}`);
});

test("Add contact and Add deal on the organization's page have it already chosen", async ({ page, api }) => {
  const org = await api.organization();
  await page.goto(`/organizations/${org.id}`);

  await page.getByRole('button', { name: 'Add contact' }).click();
  const contactForm = page.getByRole('dialog', { name: 'Add contact' });
  await expect(contactForm.getByLabel('Organization')).toHaveValue(String(org.id));
  const person = unique('Person');
  await contactForm.getByLabel('Name').fill(person);
  await contactForm.getByRole('button', { name: 'Add contact' }).click();
  await expect(contactForm).toBeHidden();
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: person })).toBeVisible();

  await page.getByRole('button', { name: 'Add deal' }).click();
  const dealForm = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dealForm.getByLabel('Organization')).toHaveValue(String(org.id));
  await expect(dealForm.getByLabel('Main contact').getByRole('option')).toHaveText(['No main contact', person]);
  const dealName = unique('Deal');
  await dealForm.getByLabel('Name').fill(dealName);
  await dealForm.getByLabel('Main contact').selectOption({ label: person });
  await dealForm.getByLabel('Value (US dollars)').fill('15000');
  await dealForm.getByRole('button', { name: 'Add deal' }).click();
  await expect(dealForm).toBeHidden();
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: dealName })).toBeVisible();
});
