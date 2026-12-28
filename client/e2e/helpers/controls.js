import { expect } from '@playwright/test';
import { isPhone } from './device.js';

// Helpers for the form controls Ledgerling draws itself (components/Select and components/DatePicker).
// They are used like a person would: open, then click.

// Opens a Select (a combobox) and clicks the option with this visible name, in the list of this combobox only
// (aria-controls): the list of another Select may still be on screen while it plays its closing animation.
export async function chooseOption(combobox, name) {
  await combobox.click();
  await expect(combobox).toHaveAttribute('aria-controls', /.+/);
  const listId = await combobox.getAttribute('aria-controls');
  await combobox.page().locator(`[id="${listId}"]`).getByRole('option', { name, exact: true }).click();
  await expect(combobox).toHaveAttribute('aria-expanded', 'false');
}

// Picks a day ("YYYY-MM-DD") in the DatePicker labelled `label` inside `scope` (a page or a dialog locator):
// opens the calendar, goes to the right month with the arrows and clicks the day.
export async function pickDate(scope, label, day) {
  const page = 'page' in scope && typeof scope.page === 'function' ? scope.page() : scope;
  await scope.getByLabel(label, { exact: true }).click();
  const calendar = page.getByRole('dialog', { name: 'Choose a date' });
  const month = day.slice(0, 7);

  for (let step = 0; step < 240; step += 1) {
    const view = await calendar.locator('[data-view]').getAttribute('data-view');
    if (view === month) break;
    await calendar.getByRole('button', { name: view < month ? 'Next month' : 'Previous month' }).click();
  }
  await calendar.locator(`[data-month="${month}"] [data-day="${day}"]`).click();
  await expect(calendar).toBeHidden();
}

// The DatePicker field labelled `label`; its data-value attribute holds the day ("YYYY-MM-DD", '' when empty)
export function dateField(scope, label) {
  return scope.getByLabel(label, { exact: true });
}

// The sheet with every filter of the Transactions page. What is chosen in it works at once.
export async function openFilters(page) {
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filters' });
  await expect(filters).toBeVisible();
  return filters;
}

// Saving the list in a file and bringing one in: beside the list of Transactions on a wide screen, in Settings on a phone
export const openPageWithFiles = (page, testInfo) => page.goto(isPhone(testInfo) ? '/settings' : '/transactions');

export async function openImport(page, testInfo) {
  await openPageWithFiles(page, testInfo);
  await page.getByRole('button', { name: 'Import CSV' }).click();
  return page.getByRole('dialog', { name: 'Import CSV' });
}

export async function closeFilters(page) {
  const filters = page.getByRole('dialog', { name: 'Filters' });
  await filters.getByRole('button', { name: 'See the results' }).click();
  await expect(filters).toBeHidden();
}
