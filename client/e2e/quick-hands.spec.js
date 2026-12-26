import { expect, test } from '@playwright/test';
import { apiCall, openDemo, register } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { waitUntilStill } from './helpers/still.js';

// People press twice, hold a key down and go on with the keyboard after saving. The app does what they meant, once
// (src/utils/strayClicks.js, src/utils/locked.js, src/hooks/useModal.js).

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

const row = (page, note) => page.getByText(note, { exact: true }).filter({ visible: true });
const quickAdd = (page) => page.getByRole('dialog', { name: 'Quick add' });

test('a double click on a trash button deletes one row, not the next one too', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The table with its trash buttons is on wide screens only');
  await register(page, testInfo, 'trash');
  await addExpenses(page, ['Breakfast', 'Lunch', 'Dinner']);
  await page.goto('/transactions');
  await expect(row(page, 'Lunch')).toBeVisible();

  await page.getByRole('button', { name: 'Delete Dinner' }).dblclick();
  await expect(row(page, 'Dinner')).toHaveCount(0);
  await waitUntilStill(page);
  await expect(row(page, 'Lunch')).toBeVisible();
  await expect(row(page, 'Breakfast')).toBeVisible();
});

test('a double click on + opens Quick add once, ready to type', async ({ page }, testInfo) => {
  await register(page, testInfo, 'plus');
  await waitUntilStill(page);
  await pressTwice(page, page.getByRole('button', { name: 'Quick add', exact: true }));
  await expect(quickAdd(page)).toBeVisible();
  await waitUntilStill(page);
  await expect(quickAdd(page)).toBeVisible();
  await page.keyboard.type('tea 10k');
  await expect(quickAdd(page).getByLabel('Quick text')).toHaveValue('tea 10k');
});

test('a double click on Save saves once, and presses nothing on the page behind', async ({ page }, testInfo) => {
  await register(page, testInfo, 'save-twice');
  await addExpenses(page, Array.from({ length: 12 }, (_, index) => `Meal ${index + 1}`));
  await page.goto('/transactions');
  await expect(row(page, 'Meal 12')).toBeVisible();

  await page.keyboard.press('n');
  await quickAdd(page).getByLabel('Quick text').fill('coffee 35k');
  await pressTwice(page, quickAdd(page).getByRole('button', { name: 'Save transaction' }));
  await expect(quickAdd(page)).toBeHidden();
  await waitUntilStill(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/transactions$/);
  await expect(page.getByText('13 transactions', { exact: true })).toBeVisible();
});

test('a budget is edited with the keyboard only, and the focus is back on its pencil', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'A phone has no keyboard');
  await openDemo(page);
  await page.goto('/budgets');
  const pencil = page.getByRole('button', { name: /^Edit the .+ budget$/ }).first();
  await pencil.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Monthly limit')).toBeFocused();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('2500000');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(pencil).toBeFocused();
  await waitUntilStill(page);
  await expect(pencil).toBeFocused();
});
