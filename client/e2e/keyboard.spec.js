import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { entrySheet } from './helpers/entry.js';

// The whole app can be used with the keyboard: every sheet and the search keep the focus inside
// while they are open, Escape closes them, and the focus goes back to what opened them (not to the top of the page).

// Presses Tab many times and says whether the focus ever reached something of the page behind the open dialog.
// (After the last button of a native modal dialog the browser may move the focus to its own toolbar, where
// document.activeElement is <body>: that is not the page behind, which stays out of reach.)
async function focusStaysIn(page, dialog) {
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press('Tab');
    const escaped = await dialog.evaluate((element) => {
      const active = document.activeElement;
      return Boolean(active) && active !== document.body && !element.contains(active);
    });
    if (escaped) return false;
  }
  return true;
}

test('a dialog keeps the focus, Escape closes it, and the focus goes back to its button', async ({ page }) => {
  await openDemo(page);
  await page.goto('/transactions');
  const add = page.getByRole('button', { name: 'New entry', exact: true }).filter({ visible: true });
  await add.focus();
  await page.keyboard.press('Enter');

  const dialog = entrySheet(page);
  await expect(dialog).toBeVisible();
  expect(await focusStaysIn(page, dialog)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();
});

test('the details of a transaction keep the focus, and Escape gives it back to the row', async ({ page }) => {
  await openDemo(page);
  await page.goto('/transactions');
  const open = page.getByRole('button', { name: /^Open details of/ }).first();
  await open.focus();
  await page.keyboard.press('Enter');

  const details = page.getByRole('dialog');
  await expect(details).toBeVisible();
  expect(await focusStaysIn(page, details)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await expect(open).toBeFocused();
});

test('the search keeps the focus in its box, and Escape gives it back', async ({ page }) => {
  await openDemo(page);
  const search = page.getByTestId('menu').getByRole('button', { name: 'Search…' });
  await search.focus();
  await page.keyboard.press('Enter');

  const palette = page.locator('dialog:has([data-testid="command-input"])');
  await expect(page.getByTestId('command-input')).toBeFocused();
  expect(await focusStaysIn(page, palette)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('command-input')).toBeHidden();
  await expect(search).toBeFocused();
});
