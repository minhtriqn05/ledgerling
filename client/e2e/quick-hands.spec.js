import { expect, test } from '@playwright/test';
import { apiCall, openDemo, register } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { deleteRow, entrySheet, lineIn, rowsWith } from './helpers/entry.js';
import { waitUntilStill } from './helpers/still.js';

// People press twice, hold a key down and go on with the keyboard after saving. The app does what they meant, once
// (src/utils/strayClicks.ts, src/utils/locked.ts, src/hooks/useModal.ts).

// Two quick clicks, or two quick taps of a finger, at the same place: whatever is there the second time
async function pressTwice(page, button) {
  if (!isPhone(test.info())) return button.dblclick();
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await button.boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  return page.touchscreen.tap(x + width / 2, y + height / 2);
}

async function addExpenses(page, notes) {
  const food = (await apiCall(page, 'GET', '/categories')).find((category) => category.name === 'Food');
  for (const note of notes) await apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount: 20000, note });
}

const row = rowsWith;

test('a double click on "Delete" deletes one row, not the next one too', async ({ page }, testInfo) => {
  await register(page, testInfo, 'trash');
  await addExpenses(page, ['Breakfast', 'Lunch', 'Dinner']);
  await page.goto('/transactions');
  await expect(row(page, 'Lunch')).toBeVisible();

  await deleteRow(page, testInfo, 'Dinner', (button) => pressTwice(page, button));
  await expect(row(page, 'Dinner')).toHaveCount(0);
  await waitUntilStill(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row(page, 'Lunch')).toBeVisible();
  await expect(row(page, 'Breakfast')).toBeVisible();
});

test('a double click on + opens the entry sheet once, ready for a sentence', async ({ page }, testInfo) => {
  await register(page, testInfo, 'plus');
  await waitUntilStill(page);
  await pressTwice(page, page.getByRole('button', { name: 'New entry', exact: true }).filter({ visible: true }));
  await expect(entrySheet(page)).toBeVisible();
  await waitUntilStill(page);
  await expect(entrySheet(page)).toHaveCount(1);
  await lineIn(entrySheet(page)).click();
  await page.keyboard.type('tea 10k');
  await expect(lineIn(entrySheet(page))).toHaveValue('tea 10k');
});

test('a double click on Save saves once, and presses nothing on the page behind', async ({ page }, testInfo) => {
  await register(page, testInfo, 'save-twice');
  await addExpenses(page, Array.from({ length: 12 }, (_, index) => `Meal ${index + 1}`));
  await page.goto('/transactions');
  await expect(row(page, 'Meal 12')).toBeVisible();

  await page.keyboard.press('n');
  await lineIn(entrySheet(page)).fill('coffee 35k');
  await pressTwice(page, entrySheet(page).getByRole('button', { name: 'Save', exact: true }));
  await expect(entrySheet(page)).toBeHidden();
  await waitUntilStill(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/transactions$/);
  await expect(page.getByText('13 transactions', { exact: true })).toBeVisible();
});

test('a budget is edited with the keyboard only, and the focus is back on its row', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone has no keyboard');
  await openDemo(page);
  await page.goto('/budgets');
  const budget = page.getByTestId('budget-row').getByRole('button').first();
  await budget.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Limit each month')).toBeFocused();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('2500000');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(budget).toBeFocused();
  await waitUntilStill(page);
  await expect(budget).toBeFocused();
});
