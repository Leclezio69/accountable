import { expect, firstColumn, search, test, unique } from './fixtures';

test('add a lead, a qualified contact and a customer', async ({ page, api }) => {
  const org = await api.organization();
  await page.goto('/contacts');
  for (const [status, label] of [
    ['lead', 'Lead'],
    ['qualified', 'Qualified'],
    ['customer', 'Customer'],
  ]) {
    const name = unique(label);
    await page.getByRole('button', { name: 'Add contact' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add contact' });
    await expect(dialog.getByLabel('Status')).toHaveValue('lead');
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByLabel('Email').fill(`${status}@shop.example`);
    await dialog.getByLabel('Organization').selectOption(String(org.id));
    await dialog.getByLabel('Status').selectOption(status);
    await dialog.getByRole('button', { name: 'Add contact' }).click();
    await expect(dialog).toBeHidden();
    await search(page, name);
    await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText(label);
  }
});

test.describe('a mistake in the form', () => {
  // The server's 422 answer shows in Chrome's console.
  test.use({ allowedConsoleError: /status of 422/ });

  test('the email format is checked, and the error shows next to the field', async ({ page }) => {
    await page.goto('/contacts');
    await page.getByRole('button', { name: 'Add contact' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add contact' });
    await dialog.getByLabel('Name').fill(unique('Bad Email'));
    await dialog.getByLabel('Email').fill('not-an-email');
    await dialog.getByRole('button', { name: 'Add contact' }).click();
    await expect(dialog.getByLabel('Email')).toHaveAccessibleDescription(/valid email/);
    await expect(dialog).toBeVisible();
  });
});

test('the columns, and search by email, phone, job title and organization', async ({ page, api }) => {
  const org = await api.organization({ name: unique('Searchable Org') });
  const tag = unique('x').split(' ')[1];
  const contact = await api.contact({
    organization_id: org.id,
    email: `person.${tag}@searchable.example`,
    phone: `(999) 555-${String(Date.now()).slice(-4)}`,
    job_title: `Head of ${tag}`,
  });
  await page.goto('/contacts');
  await expect(page.getByRole('columnheader')).toHaveText([
    'Name',
    'Status',
    'Job title',
    'Organization',
    'Email',
    'Phone',
    'Actions',
  ]);

  for (const term of [contact.email, contact.phone, `of ${tag}`, org.name.toLowerCase()]) {
    await search(page, String(term));
    expect(await firstColumn(page)).toEqual([contact.name]);
  }
});

test('the status filter shows counts, works with search, and survives a reload and Back', async ({ page, api }) => {
  const tag = unique('Filter');
  await api.contact({ name: `${tag} lead`, status: 'lead' });
  await api.contact({ name: `${tag} customer`, status: 'customer' });
  const all = await api.get('/contacts');
  const count = (status: string) => all.filter((c: { status: string }) => c.status === status).length;

  await page.goto('/contacts');
  const filter = page.getByRole('group', { name: 'Filter by status' });
  await expect(filter.getByRole('button', { name: /^All/ })).toContainText(String(all.length));
  await expect(filter.getByRole('button', { name: /^Leads/ })).toContainText(String(count('lead')));
  await expect(filter.getByRole('button', { name: /^Customers/ })).toContainText(String(count('customer')));

  await filter.getByRole('button', { name: /^Customers/ }).click();
  await expect(page).toHaveURL(/\?status=customer$/);
  await search(page, tag);
  expect(await firstColumn(page)).toEqual([`${tag} customer`]);

  await page.reload();
  await expect(
    page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: /^Customers/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await search(page, tag);
  expect(await firstColumn(page)).toEqual([`${tag} customer`]);

  await page
    .getByRole('group', { name: 'Filter by status' })
    .getByRole('button', { name: /^Leads/ })
    .click();
  await expect(page).toHaveURL(/\?status=lead$/);
  await page.goBack();
  await expect(page).toHaveURL(/\?status=customer$/);
  await expect(
    page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: /^Customers/ }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test("the contact's page shows links, their organization, their deals and their timeline", async ({ page, api }) => {
  const org = await api.organization();
  const contact = await api.contact({
    organization_id: org.id,
    email: 'dana@linked.example',
    phone: '(312) 555-0142',
    job_title: 'Operations director',
  });
  const deal = await api.deal(org.id, { main_contact_id: contact.id });
  const own = await api.activity({ contact_id: contact.id, type: 'call', occurred_at: '2026-02-01T15:00:00Z' });
  const onDeal = await api.activity({ deal_id: deal.id, type: 'email', occurred_at: '2026-02-02T15:00:00Z' });

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole('heading', { level: 1, name: contact.name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'dana@linked.example' })).toHaveAttribute(
    'href',
    'mailto:dana@linked.example',
  );
  await expect(page.getByRole('link', { name: '(312) 555-0142' })).toHaveAttribute('href', 'tel:3125550142');
  await expect(page.getByRole('link', { name: org.name })).toHaveAttribute('href', `/organizations/${org.id}`);
  await expect(page.getByText('Operations director')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Deals as main contact' }).getByRole('link', { name: deal.name }),
  ).toBeVisible();

  const entries = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem');
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toContainText(onDeal.description);
  await expect(entries.nth(0)).toContainText(`on ${deal.name}`);
  await expect(entries.nth(1)).toContainText(own.description);
  await expect(entries.nth(1)).not.toContainText('with');
});

test('edit a contact, and delete one with its message', async ({ page, api }) => {
  const org = await api.organization();
  const contact = await api.contact({ organization_id: org.id });
  await api.deal(org.id, { main_contact_id: contact.id });
  await api.activity({ contact_id: contact.id });

  await page.goto('/contacts');
  await search(page, contact.name);
  await page.getByRole('button', { name: `Edit ${contact.name}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit contact' });
  await dialog.getByLabel('Job title').fill('Head of buying');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: new RegExp(contact.name) })).toContainText('Head of buying');

  await page.getByRole('button', { name: `Delete ${contact.name}` }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete contact' });
  await expect(confirm).toContainText(
    `${contact.name} will be deleted. This also deletes 1 activity. 1 deal will have no main contact.`,
  );
  await confirm.getByRole('button', { name: 'Delete contact' }).click();
  await expect(page.getByText(`No matches for '${contact.name}'`)).toBeVisible();
});

test('changing the organization warns about their deals before saving', async ({ page, api }) => {
  const first = await api.organization();
  const second = await api.organization();
  const contact = await api.contact({ organization_id: first.id });
  const deal = await api.deal(first.id, { main_contact_id: contact.id });

  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit contact' });
  await dialog.getByLabel('Organization').selectOption(String(second.id));
  await expect(dialog.getByRole('status')).toHaveText(
    `${contact.name} will stop being the main contact on 1 deal at their current organization.`,
  );
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Not the main contact on any deal.')).toBeVisible();
  expect((await api.get(`/deals/${deal.id}`)).main_contact_id).toBeNull();
});
