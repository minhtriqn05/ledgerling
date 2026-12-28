import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { closeFilters, dateField, openFilters, openImport, pickDate } from './helpers/controls.js';
import { isPhone } from './helpers/device.js';
import { choose, openEntry } from './helpers/entry.js';

// The form controls Ledgerling draws itself: the Select lists, the calendar of the DatePicker,
// the CSV drop zone and the checkboxes. None of them is a browser default any more.

// Today in Vietnam, "YYYY-MM-DD"
function today() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

test('the filters of the transactions work at once, are in the address, and one press takes each away', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'filters');
  await page.goto('/transactions');
  let filters = await openFilters(page);

  // One press for a category: those of the expenses, and those of the income once only the income is listed
  await expect(filters.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Food', exact: true })).toBeVisible();
  await closeFilters(page);
  const kind = (name) => page.getByRole('group', { name: 'Filters' }).getByRole('button', { name, exact: true });
  await kind('Income').click();
  filters = await openFilters(page);
  await expect(filters.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Salary', exact: true })).toBeVisible();
  await closeFilters(page);
  await kind('Everything').click();
  filters = await openFilters(page);
  await choose(filters, 'Category', 'Food');
  await expect(page).toHaveURL(/category=/);

  // From: a calendar in the user's language; the day goes to the URL
  const day = `${today().slice(0, 8)}01`;
  await pickDate(filters, 'From', day);
  await expect(page).toHaveURL(new RegExp(`from=${day}`));
  await expect(dateField(filters, 'From')).toHaveAttribute('data-value', day);

  // "Clear" in the calendar empties an optional date
  await dateField(filters, 'From').click();
  await page.getByRole('dialog', { name: 'Choose a date' }).getByRole('button', { name: 'Clear' }).click();
  await expect(page).not.toHaveURL(/from=/);
  await expect(dateField(filters, 'From')).toHaveText('Pick a date');

  // Closed, the page says what is set, and a press on it takes it away
  await closeFilters(page);
  await page.getByRole('button', { name: 'Remove the filter Food' }).click();
  await expect(page).not.toHaveURL(/category=/);
  filters = await openFilters(page);
  await expect(filters.getByRole('group', { name: 'Category' }).getByRole('button', { pressed: true })).toHaveCount(0);
});

test('a long list opens at its chosen option, also in a window that is too short for the list', async ({ page }, testInfo) => {
  await register(page, testInfo, 'long-list');
  await page.goto('/settings');
  await page.setViewportSize({ ...page.viewportSize(), height: 460 });
  const language = page.getByTestId('language-select').filter({ visible: true });
  await language.scrollIntoViewIfNeeded();
  await language.click();
  const list = page.getByRole('listbox');
  await list.getByRole('option').last().scrollIntoViewIfNeeded();
  const last = await list.getByRole('option').last().textContent();
  await list.getByRole('option').last().click();
  await expect(list).toBeHidden();

  await language.scrollIntoViewIfNeeded();
  await expect(language).toContainText(last);
  await language.click();
  await expect(page.getByRole('listbox').getByRole('option', { name: last })).toBeInViewport({ ratio: 0.9 });
});

test('Escape closes the calendar inside a dialog, and not the dialog', async ({ page }, testInfo) => {
  await register(page, testInfo, 'escape');
  await page.goto('/transactions');
  const dialog = await openEntry(page);

  await dialog.getByRole('group', { name: 'Date' }).getByRole('button', { name: 'Other' }).click();
  const calendar = page.getByRole('dialog', { name: 'Choose a date' });
  await expect(calendar).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(calendar).toBeHidden();
  await expect(dialog).toBeVisible();
});

test('the CSV drop zone shows the chosen file', async ({ page }, testInfo) => {
  await register(page, testInfo, 'drop');
  const dialog = await openImport(page, testInfo);

  await expect(dialog.getByText('Choose a CSV file')).toBeVisible();
  // Nobody drags a file with a finger
  await expect(dialog.getByText(/^Or drop it here\./)).toHaveCount(isPhone(testInfo) ? 0 : 1);
  const csv = `Date,Type,Category,Amount,Currency,Note,Tags\r\n${today()} 12:00,expense,Food,45000,VND,Lunch,`;
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'october.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });

  await expect(dialog.getByText('october.csv')).toBeVisible();
  await expect(dialog.getByText('Choose another file')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Import 1 entry' })).toBeEnabled();
});
