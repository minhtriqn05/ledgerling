import { test, expect } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { chooseOption } from './helpers/controls.js';
import { goTo } from './helpers/device.js';
import { amountIn, entrySheet, openEntry, rowsWith } from './helpers/entry.js';

// Languages, category icons and the details of a transaction.

// The words of the app on a device that has never opened it
async function firstVisit(browser, locale) {
  const context = await browser.newContext({ locale });
  const page = await context.newPage();
  await page.goto('/login');
  return page;
}

test('a first visit is in the language of the device', async ({ browser }) => {
  const page = await firstVisit(browser, 'de-DE');
  await expect(page.getByRole('heading', { name: 'Willkommen zurück' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByTestId('language-select')).toHaveAttribute('data-value', 'de');
  await page.context().close();
});

test('a first visit is in English when the app does not speak the language of the device', async ({ browser }) => {
  const page = await firstVisit(browser, 'pt-BR');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('language-select')).toHaveAttribute('data-value', 'en');
  await page.context().close();
});

test('the language picker on the Login page changes the page, and server errors follow by their code', async ({ page }) => {
  await page.goto('/login');
  await chooseOption(page.getByTestId('language-select'), 'Tiếng Việt');

  await expect(page.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');

  // A wrong password: the API answers with the code INVALID_CREDENTIALS and an English message
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu không đúng');
});

test('switching to Tiếng Việt translates the menu, and F5 keeps the language', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'lang');
  await goTo(page, 'Settings');

  const language = page.getByTestId('language-select').filter({ visible: true });
  await chooseOption(language, 'Tiếng Việt');

  // The pages that are always in reach: in the menu, or in the bar of a phone
  const translated = page.getByRole('navigation', { name: 'Điều hướng chính' }).or(page.getByTestId('bottom-bar')).filter({ visible: true });
  await expect(translated.getByRole('link', { name: 'Tổng quan' })).toBeVisible();
  await expect(translated.getByRole('link', { name: 'Tiết kiệm' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page).toHaveTitle('Cài đặt · Ledgerling');

  await page.reload();

  await expect(translated.getByRole('link', { name: 'Tiết kiệm' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(language).toHaveAttribute('data-value', 'vi');
});

test('categories show an icon and never a letter, also for an old category without an icon', async ({ page }, testInfo) => {
  await register(page, testInfo, 'icons');

  // A category made through the API without an icon, like the ones saved before icons existed
  await apiCall(page, 'POST', '/categories', { name: 'Zzz mystery', type: 'expense', color: '#4A9FE3' });

  await page.goto('/categories');
  const cards = page.getByTestId('category-tile');
  await expect(cards.filter({ hasText: 'Zzz mystery' })).toBeVisible();

  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(6);
  for (let index = 0; index < count; index += 1) {
    const mark = cards.nth(index).getByTestId('category-mark');
    await mark.scrollIntoViewIfNeeded();
    await expect.poll(() => mark.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    await expect(mark).toHaveText(''); // no letter next to or instead of the icon
  }
});

test('a click on a transaction opens its details, with Edit and Delete', async ({ page }, testInfo) => {
  await register(page, testInfo, 'details');
  const food = (await apiCall(page, 'GET', '/categories')).find((c) => c.name === 'Food');
  await apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount: 45000, note: 'Pho', tags: ['lunch'] });

  await page.goto('/transactions');
  const open = () => rowsWith(page, 'Pho').getByRole('button', { name: /^Open details/ }).click();
  await open();

  const details = page.getByRole('dialog', { name: 'Pho' });
  await expect(details).toBeVisible();
  await expect(details).toContainText('−45,000');
  await expect(details).toContainText('Food');
  await expect(details).toContainText('#lunch');

  // Escape closes it
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();

  // Edit opens the sheet with the same transaction
  await open();
  await details.getByRole('button', { name: 'Edit', exact: true }).click();
  const sheet = entrySheet(page);
  await expect(sheet.getByLabel('Note')).toHaveValue('Pho');
  await expect(amountIn(sheet)).toHaveValue('45,000');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  // Delete removes it, with a few seconds to undo
  await open();
  await details.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Transaction deleted' })).toBeVisible();
  await expect(rowsWith(page, 'Pho')).toHaveCount(0);
});

test('with prefers-reduced-motion the dialogs still open and close', async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await register(page, testInfo, 'reduced');

  const sheet = await openEntry(page);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await context.close();
});
