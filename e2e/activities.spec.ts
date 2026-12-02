import { day, expect, test, unique } from './fixtures';

test("log an activity on a deal: it's newest first on the deal's timeline and its main contact's", async ({
  page,
  api,
}) => {
  const org = await api.organization();
  const contact = await api.contact({ organization_id: org.id });
  const deal = await api.deal(org.id, { main_contact_id: contact.id });
  await api.activity({ deal_id: deal.id, occurred_at: '2026-03-01T15:00:00Z' });

  await page.goto(`/deals/${deal.id}`);
  const composer = page.getByRole('form', { name: 'Log activity' });
  const description = unique('Called about the renewal');
  await composer.getByLabel('Type').selectOption('call');
  await composer.getByLabel('Description').fill(description);
  await composer.getByRole('button', { name: 'Log activity' }).click();
  await expect(composer.getByLabel('Description')).toHaveValue('');

  const entries = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem');
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText(description);
  await expect(entries.first()).toContainText('Call:');

  await page.goto(`/contacts/${contact.id}`);
  const contactEntries = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem');
  await expect(contactEntries.first()).toContainText(description);
  await expect(contactEntries.first()).toContainText(`on ${deal.name}`);
});

test('a follow-up is ticked done from a timeline, and unticked', async ({ page, api }) => {
  const contact = await api.contact();
  const followUp = await api.activity({ contact_id: contact.id, follow_up_date: day(-2) });
  await page.goto(`/contacts/${contact.id}`);
  const entry = page
    .getByRole('list', { name: 'Timeline' })
    .getByRole('listitem')
    .filter({ hasText: followUp.description });
  await expect(entry).toContainText('Overdue');
  const done = entry.getByRole('checkbox', { name: `Mark done: ${followUp.description}` });

  // The tick shows within a frame, so click and then wait for it rather than using check().
  await done.click();
  await expect(done).toBeChecked();
  await expect(entry).not.toContainText('Overdue');
  await expect.poll(async () => (await api.get(`/contacts/${contact.id}/timeline`))[0].done).toBe(true);

  await page.reload();
  await expect(done).toBeChecked();
  await done.click();
  await expect(done).not.toBeChecked();
  await expect(entry).toContainText('Overdue');
  await expect.poll(async () => (await api.get(`/contacts/${contact.id}/timeline`))[0].done).toBe(false);
});

test('log a follow-up on a contact, then edit and delete it', async ({ page, api }) => {
  const contact = await api.contact();
  await page.goto(`/contacts/${contact.id}`);
  const composer = page.getByRole('form', { name: 'Log activity' });
  const description = unique('Send the price list');
  await composer.getByLabel('Type').selectOption('email');
  await composer.getByLabel('Description').fill(description);
  await composer.getByLabel('Follow-up date').fill(day(3));
  await composer.getByRole('button', { name: 'Log activity' }).click();

  const entry = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').filter({ hasText: description });
  await expect(entry).toContainText('Follow up');

  await entry.getByRole('button', { name: `Edit activity: ${description}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit activity' });
  await expect(dialog.getByLabel('Type')).toHaveValue('email');
  await dialog.getByLabel('Description').fill(`${description} and the terms`);
  await dialog.getByLabel('When').fill('2026-02-03T09:30');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  const edited = page
    .getByRole('list', { name: 'Timeline' })
    .getByRole('listitem')
    .filter({ hasText: `${description} and the terms` });
  await expect(edited).toContainText('Feb 3, 2026, 9:30 AM');

  await edited.getByRole('button', { name: /^Delete activity/ }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete activity' });
  await confirm.getByRole('button', { name: 'Delete activity' }).click();
  await expect(page.getByText('Nothing logged yet.')).toBeVisible();
});

test('automatic entries have no Edit or Delete', async ({ page, api }) => {
  const org = await api.organization();
  const contact = await api.contact({ organization_id: org.id });
  const deal = await api.deal(org.id, { stage: 'negotiation', main_contact_id: contact.id });
  await api.move(deal.id, 'won');

  await page.goto(`/contacts/${contact.id}`);
  const entries = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem');
  await expect(entries).toHaveCount(2);
  await expect(entries.filter({ hasText: 'Moved from Negotiation to Won' })).toBeVisible();
  await expect(entries.filter({ hasText: `Became a customer when ${deal.name} was won` })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('button')).toHaveCount(0);
});

test('a follow-up shows on the dashboard, is ticked done there and from a timeline, then unticked', async ({
  page,
  api,
}) => {
  const contact = await api.contact();
  const followUp = await api.activity({ contact_id: contact.id, follow_up_date: day(0) });
  await page.goto('/');
  const panel = page.getByRole('region', { name: 'Follow-ups' });
  const today = panel.getByRole('region', { name: /^Today/ });
  await expect(today.getByText(followUp.description)).toBeVisible();
  await expect(today.getByRole('link', { name: contact.name })).toBeVisible();

  await today.getByRole('checkbox', { name: `Mark done: ${followUp.description}` }).click();
  await expect(panel.getByText(followUp.description)).toHaveCount(0);
  await expect.poll(async () => (await api.get(`/contacts/${contact.id}/timeline`))[0].done).toBe(true);

  await page.goto(`/contacts/${contact.id}`);
  const done = page.getByRole('checkbox', { name: `Mark done: ${followUp.description}` });
  await expect(done).toBeChecked();
  await done.click();
  await expect(done).not.toBeChecked();
  await expect.poll(async () => (await api.get(`/contacts/${contact.id}/timeline`))[0].done).toBe(false);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByText(followUp.description)).toBeVisible();
});
