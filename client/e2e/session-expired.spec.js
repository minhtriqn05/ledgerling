import { expect, test } from '@playwright/test';
import { PASSWORD, apiCall, register } from './helpers/account.js';
import { waitUntilStill } from './helpers/still.js';

// A session that ended on the server: the app says so over the open page, and the login leads back to it.

test('a 401 shows the dialog over the page, and the login comes back to the same page', async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'expired');
  await page.goto('/reports?tab=yearly');
  await expect(page.getByRole('heading', { name: 'Reports', level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');

  // The token stops working, and the next request of this page is answered with 401
  await page.evaluate(() => localStorage.setItem('token', 'expired-token'));
  await page.getByRole('group', { name: 'Report type' }).getByRole('button', { name: 'Calendar' }).click();

  const dialog = page.getByRole('dialog', { name: 'Session expired' });
  await expect(dialog).toBeVisible();
  // The visitor is not thrown out: the page is still there behind the dialog
  await expect(page).toHaveURL(/\/reports\?tab=calendar/);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

  await dialog.getByRole('button', { name: 'Log in again' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page).toHaveURL(/\/reports\?tab=calendar/);
  await expect(page.getByRole('heading', { name: 'Reports', level: 1 })).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test('also from the Dashboard: the way leads to the login and back, not to the landing page', async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'expired-home');
  // The first transaction brings the numbers of the month, and with them the arrows to the other months
  const category = (await apiCall(page, 'GET', '/categories')).find(({ name }) => name === 'Food');
  await apiCall(page, 'POST', '/transactions', { categoryId: category._id, amount: 50000 });
  await expect(page.getByRole('button', { name: /previous month/i }).first()).toBeVisible();
  // The click below must make the first request with the old token: everything the page asks for is answered before
  await waitUntilStill(page);
  await page.evaluate(() => localStorage.setItem('token', 'expired-token'));

  await page.getByRole('button', { name: /next month|previous month/i }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Session expired' });
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});

test('a wrong password on the login page is not a session that expired', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Invalid email or password' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Session expired' })).toHaveCount(0);
});
