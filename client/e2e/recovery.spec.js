import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { apiCall, keepTheCode, PASSWORD, register } from './helpers/account.js';
import { logOut } from './helpers/device.js';

// Getting back to one's own book: with the recovery code after a forgotten password, and with a backup after everything else.

test('a forgotten password: the code opens the book, and a new one takes its place', { tag: '@smoke' }, async ({ page }, testInfo) => {
  const email = `e2e-forgot-${testInfo.project.name}-${crypto.randomUUID().slice(0, 13)}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill('Forgetful Person');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  const first = await keepTheCode(page);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await logOut(page);

  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password', level: 1 })).toBeVisible();
  const reset = async (code, password) => {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Recovery code').fill(code);
    await page.getByLabel('New password').fill(password);
    await page.getByRole('button', { name: 'Reset and log in' }).click();
  };
  await reset('AAAA-BBBB-CCCC-DDDD', 'secret-two');
  await expect(page.getByText('The email or the recovery code is wrong.')).toBeVisible();
  // Small letters and no lines between them count too
  await reset(first.toLowerCase().replaceAll('-', ''), 'secret-two');
  const second = await keepTheCode(page);
  expect(second).not.toBe(first);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

  // The first code is used up
  await logOut(page);
  await page.goto('/forgot-password');
  await reset(first, 'secret-three');
  await expect(page.getByText('The email or the recovery code is wrong.')).toBeVisible();
});

test('a new recovery code in Settings, and the reminder on the Dashboard for an account without one', async ({ page }, testInfo) => {
  await register(page, testInfo, 'code');
  // An account from before there were codes, with something written in its book
  await page.route('**/api/auth/me', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, data: { ...body.data, hasRecoveryCode: false } } });
  });
  const [wallet] = await apiCall(page, 'GET', '/wallets');
  const category = (await apiCall(page, 'GET', '/categories')).find(({ type }) => type === 'expense');
  await apiCall(page, 'POST', '/transactions', { amount: 35000, categoryId: category._id, walletId: wallet._id, date: new Date().toISOString() });
  await page.goto('/');
  const reminder = page.getByRole('complementary', { name: 'About your account' });
  await expect(reminder).toContainText('You have no recovery code yet.');
  await reminder.getByRole('button', { name: 'Make a code' }).click();
  const step = page.getByRole('dialog', { name: 'Recovery code' });
  await step.getByLabel('Your password').fill('not-the-password');
  await step.getByRole('button', { name: 'Make a new code' }).click();
  await expect(step.getByRole('alert')).toContainText('The password is incorrect');
  await step.getByLabel('Your password').fill(PASSWORD);
  await step.getByRole('button', { name: 'Make a new code' }).click();
  const shown = page.getByRole('dialog', { name: 'Keep this code safe' });
  await expect(shown.getByText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/)).toBeVisible();

  const picture = page.waitForEvent('download');
  await shown.getByRole('button', { name: 'Save as a picture' }).click();
  expect((await picture).suggestedFilename()).toBe('ledgerling-recovery-code.png');
  await shown.getByRole('button', { name: 'I have kept the code' }).click();
  await expect(shown).toBeHidden();
  await expect(reminder).toHaveCount(0);
});

test('a backup brings every number to a new account', async ({ page, browser, baseURL }, testInfo) => {
  await register(page, testInfo, 'backup');
  const [wallet] = await apiCall(page, 'GET', '/wallets');
  await apiCall(page, 'PATCH', `/wallets/${wallet._id}`, { initialBalance: 5000000 });
  const category = (await apiCall(page, 'GET', '/categories')).find(({ type }) => type === 'expense');
  await apiCall(page, 'POST', '/transactions', { amount: 185000, categoryId: category._id, walletId: wallet._id, date: new Date().toISOString(), note: 'Lunch to keep' });
  await page.goto('/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download a copy' }).click();
  const path = await (await download).path();
  expect(JSON.parse(readFileSync(path, 'utf8')).transactions).toHaveLength(1);
  await expect(page.getByText(/^Last one on /)).toBeVisible();

  const other = await browser.newContext({ baseURL });
  const fresh = await other.newPage();
  await register(fresh, testInfo, 'restored');
  await fresh.goto('/settings');
  await fresh.getByRole('button', { name: 'Choose a backup' }).click();
  const sheet = fresh.getByRole('dialog', { name: 'Restore a backup' });
  await sheet.locator('input[type="file"]').setInputFiles({ name: 'book.json', mimeType: 'application/json', buffer: readFileSync(path) });
  await expect(sheet.getByText('1 new of 1').first()).toBeVisible();
  await sheet.getByRole('button', { name: 'Replace all' }).click();
  await sheet.getByRole('button', { name: 'Delete the book and replace it' }).click();
  await expect(fresh.getByText('The backup was restored')).toBeVisible();
  await expect(sheet).toBeHidden();
  await fresh.goto('/');
  await expect(fresh.getByTestId('stat-available')).toContainText('4,815,000');
  await fresh.goto('/transactions');
  await expect(fresh.getByText('Lunch to keep').first()).toBeVisible();
  await other.close();
});
