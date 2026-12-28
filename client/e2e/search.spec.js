import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { entrySheet } from './helpers/entry.js';

// The search over the whole app: a page, something to do, a transaction, another language.
const input = (page) => page.getByTestId('command-input');

test('Ctrl+K, type, Enter jumps to the page; Escape and Ctrl+K close it', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'palette');

  await page.keyboard.press('Control+k');
  await expect(input(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(input(page)).toBeHidden();

  // The same keys while typing in a field
  await page.goto('/transactions');
  await page.getByRole('searchbox', { name: 'Search the transactions' }).focus();
  await page.keyboard.press('Control+k');
  await expect(input(page)).toBeFocused();
  await page.keyboard.press('Control+k');
  await expect(input(page)).toBeHidden();

  await page.keyboard.press('Meta+k');
  await input(page).fill('budg');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/budgets$/);
  await expect(page.getByRole('heading', { name: 'Budgets', level: 1 })).toBeVisible();

  // A part of Settings (the keys are ignored while a dialog is still closing)
  await expect(input(page)).toBeHidden();
  await page.keyboard.press('Control+k');
  await input(page).fill('password');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/settings\/security$/);
});

test('finds a transaction of any month by its note and opens it', async ({ page }, testInfo) => {
  await register(page, testInfo, 'find');
  const food = (await apiCall(page, 'GET', '/categories')).find((c) => c.name === 'Food');
  await apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount: 12000, note: 'Zebra cake', date: '2025-03-14T05:00:00.000Z' });

  await page.keyboard.press('Control+k');
  await input(page).fill('zebra');
  const row = page.getByRole('option', { name: /Zebra cake/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText('2025');
  await row.click();

  // Its details, over the page that was open
  await expect(input(page)).toBeHidden();
  const details = page.getByRole('dialog', { name: 'Zebra cake' });
  await expect(details).toContainText('−12,000');
  await expect(details).toContainText('2025');
  await expect(page).toHaveURL(/\/$/);
});

test('opens the entry sheet, changes the theme and the language', async ({ page }, testInfo) => {
  await register(page, testInfo, 'run');

  await page.keyboard.press('Control+k');
  await input(page).fill('write an exp');
  await page.keyboard.press('Enter');
  await expect(entrySheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(entrySheet(page)).toBeHidden();

  const before = await page.locator('html').getAttribute('data-theme');
  await page.keyboard.press('Control+k');
  await input(page).fill('theme');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', before);

  // The keys are ignored while a dialog is still closing
  await expect(input(page)).toBeHidden();
  await page.keyboard.press('Control+k');
  await input(page).fill('language');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option')).toHaveCount(8);
  await input(page).fill('deut');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeVisible();
});

test('can be opened with the mouse or a finger, from the search button in the menu', async ({ page }, testInfo) => {
  await register(page, testInfo, 'button');
  await page.getByTestId('menu').getByRole('button', { name: 'Search…' }).click();
  await expect(input(page)).toBeFocused();
});
