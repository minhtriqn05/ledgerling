import { expect, test } from '@playwright/test';
import { openDemo, register } from './helpers/account.js';
import { goTo } from './helpers/device.js';
import { openEntry } from './helpers/entry.js';

// What belongs to the app on a phone: the example of a message in the demo, the step back, the language of the device.

test('the demo only shows what a phone would say, and each kind leads to its page', async ({ page }) => {
  await openDemo(page);
  await page.goto('/settings/notifications');
  const settings = page.getByRole('region', { name: 'Phone notifications' });
  await expect(settings).toContainText('only shows an example');

  const card = page.getByRole('status').filter({ hasText: 'Ledgerling' });
  await settings.getByRole('button', { name: 'Try one' }).click();
  await expect(card).toContainText('Nothing written down today');
  await settings.getByRole('button', { name: 'Try one' }).click();
  await expect(card).toContainText('Due tomorrow: Rent');
  await card.getByRole('button', { name: 'See this entry' }).click();
  await expect(page).toHaveURL(/\/recurring$/);
  await expect(card).toHaveCount(0);
});

test('a step back closes the open sheet first, then leaves the page', async ({ page }, testInfo) => {
  await register(page, testInfo, 'stepback');
  await goTo(page, 'Transactions');
  const sheet = await openEntry(page);
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
});

test.describe('a phone in Vietnamese', () => {
  test.use({ locale: 'vi-VN' });

  test('sees the app in Vietnamese the first time, without having chosen it', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
    await page.goto('/welcome');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  });
});
