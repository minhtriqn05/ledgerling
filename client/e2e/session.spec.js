import { expect, test } from '@playwright/test';
import { PASSWORD, apiCall, openDemo, register } from './helpers/account.js';
import { chooseOption } from './helpers/controls.js';
import { isPhone, openMenuIfNeeded } from './helpers/device.js';
import { keptAnswers } from './helpers/kept.js';

// Who is signed in: in every tab of the browser, at the next start of the app, and in the demo, which many people share.

// Another tab of the same browser, with its live connection
async function openTab(page, path) {
  const tab = await page.context().newPage();
  await tab.goto(path);
  await expect(tab.getByTestId('live-status')).toHaveAttribute('data-status', 'live', { timeout: 10000 });
  return tab;
}

async function openAccountMenu(page) {
  await openMenuIfNeeded(page);
  await page.getByTestId('account').click();
}

const visibleNote = (page, note) => page.getByText(note).filter({ visible: true });

async function addExpense(page, note) {
  const food = (await apiCall(page, 'GET', '/categories')).find(({ name }) => name === 'Food');
  await apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount: 45000, note });
}

test('a log out in one tab closes the other tabs too', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'tabs-out');
  const other = await openTab(page, '/budgets');

  await openAccountMenu(page);
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(other).toHaveURL(/\/login$/);
  await expect(other.getByRole('dialog')).toHaveCount(0);
  expect(await keptAnswers(other)).toEqual([]);
});

test('after a changed password the other tabs go on with the new session', async ({ page }, testInfo) => {
  await register(page, testInfo, 'tabs-password');
  await addExpense(page, 'Before the change');
  const other = await openTab(page, '/transactions');
  await expect(visibleNote(other, 'Before the change')).toBeVisible();

  await page.goto('/settings/security');
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill('Correct-Horse-42');
  await page.getByLabel('Repeat new password').fill('Correct-Horse-42');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed. Other devices were logged out.')).toBeVisible();

  // Its live connection uses the new token: it hears of what is saved now, and never asked for a login
  await addExpense(page, 'After the change');
  await expect(visibleNote(other, 'After the change')).toBeVisible({ timeout: 10000 });
  await expect(other.getByRole('dialog', { name: 'Session expired' })).toHaveCount(0);
});

test('a session that ended since the last visit says so, and the login comes back to the page', async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'ended');
  await expect.poll(() => keptAnswers(page)).toEqual(expect.arrayContaining(['me']));
  await page.evaluate(() => localStorage.setItem('token', 'an-old-token'));
  await page.goto('/budgets');

  const dialog = page.getByRole('dialog', { name: 'Session expired' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('h1')).toHaveText('Budgets');
  await dialog.getByRole('button', { name: 'Log in again' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/budgets$/);
  await expect(dialog).toHaveCount(0);
});

test('a deleted transaction does not come back when the app is closed before the time for Undo is over', async ({ page }, testInfo) => {
  await register(page, testInfo, 'swiped-away');
  await addExpense(page, 'Lunch');
  await addExpense(page, 'Dinner');
  await page.goto('/transactions');

  // A phone that ends the page lets nothing out any more
  await page.route('**/api/transactions/*', (route) => (route.request().method() === 'DELETE' ? route.abort() : route.fallback()));
  if (isPhone(testInfo)) {
    await visibleNote(page, 'Lunch').click();
    await page.getByRole('dialog', { name: 'Transaction details' }).getByRole('button', { name: 'Delete', exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Delete Lunch' }).click();
  }
  await expect(visibleNote(page, 'Lunch')).toHaveCount(0);

  const again = await page.context().newPage();
  await page.close();
  await again.goto('/transactions');
  await expect(visibleNote(again, 'Dinner')).toBeVisible();
  await expect(visibleNote(again, 'Lunch')).toHaveCount(0);
  await expect.poll(async () => (await apiCall(again, 'GET', '/transactions')).map(({ note }) => note)).toEqual(['Dinner']);
});

test('the language and the theme of one visitor of the demo are not those of the next one', async ({ browser, baseURL }, testInfo) => {
  const visit = async () => (await browser.newContext({ baseURL, ...testInfo.project.use })).newPage();
  const html = (page) => page.locator('html');

  const first = await visit();
  await openDemo(first);
  await first.goto('/settings/appearance');
  await first.getByRole('radio', { name: 'Light' }).click();
  await expect(html(first)).toHaveAttribute('data-theme', 'light');
  await openMenuIfNeeded(first);
  await chooseOption(first.getByTestId('language-select'), 'Tiếng Việt');
  await expect(html(first)).toHaveAttribute('lang', 'vi');

  const second = await visit();
  await openDemo(second);
  await expect(html(second)).toHaveAttribute('lang', 'en');
  await expect(html(second)).toHaveAttribute('data-theme', 'dark');

  // The first one finds the app as they left it
  await first.reload();
  await expect(html(first)).toHaveAttribute('lang', 'vi');
  await expect(html(first)).toHaveAttribute('data-theme', 'light');
  await Promise.all([first.context().close(), second.context().close()]);
});
