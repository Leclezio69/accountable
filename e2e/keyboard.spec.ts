import { expect, search, test, unique } from './fixtures';

test("Tab reaches a row's Edit button, with focus visible", async ({ page, api }) => {
  const org = await api.organization({ name: `Aaa ${unique('Keyboard')}` });
  await page.goto('/organizations');
  await search(page, org.name);
  const edit = page.getByRole('button', { name: `Edit ${org.name}` });
  for (let presses = 0; presses < 20 && !(await edit.evaluate((el) => el === document.activeElement)); presses++) {
    await page.keyboard.press('Tab');
  }
  await expect(edit).toBeFocused();
  await expect(edit).toHaveCSS('outline-style', 'solid');
  await expect(edit).toHaveCSS('outline-color', 'rgb(17, 138, 178)');
});

test('Enter submits the form, Escape closes the dialog, and focus returns to the button that opened it', async ({
  page,
}) => {
  const name = unique('Keyed In');
  await page.goto('/organizations');
  const add = page.getByRole('button', { name: 'Add organization' });
  await add.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();

  await search(page, name);
  const edit = page.getByRole('button', { name: `Edit ${name}` });
  await edit.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Edit organization' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(edit).toBeFocused();
});

test('sort headings are buttons that tell screen readers the direction', async ({ page }) => {
  await page.goto('/deals');
  const value = page.getByRole('columnheader', { name: 'Value' });
  await value.getByRole('button').focus();
  await page.keyboard.press('Enter');
  await expect(value).toHaveAttribute('aria-sort', 'ascending');
  await page.keyboard.press('Enter');
  await expect(value).toHaveAttribute('aria-sort', 'descending');
});
