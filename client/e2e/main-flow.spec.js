import { expect, test } from '@playwright/test';
import { keepTheCode } from './helpers/account.js';
import { goTo, logOut } from './helpers/device.js';
import { amountIn, choose, openEntry, rowsWith, save } from './helpers/entry.js';

test('register → add a transaction → see it everywhere → log out', { tag: '@smoke' }, async ({ page }, testInfo) => {
  // A new account for every run and every project (desktop / mobile)
  const email = `e2e-${testInfo.project.name}-${Date.now()}@example.com`;

  // 1. Register
  await page.goto('/register');
  await page.getByLabel('Name').fill('E2E Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await keepTheCode(page);

  // 2. The new account lands on an empty Dashboard
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByTestId('get-started')).toBeVisible();

  // 3. Add an expense on the Transactions page
  await goTo(page, 'Transactions');
  await expect(page.getByRole('heading', { name: /^No transactions in / })).toBeVisible();
  const sheet = await openEntry(page);
  await amountIn(sheet).fill('185000');
  await choose(sheet, 'Category', 'Food');
  await sheet.getByLabel('Note').fill('Lunch e2e');
  await save(sheet);

  // 4. It is in the list, and counted under it
  await expect(rowsWith(page, 'Lunch e2e')).toHaveCount(1);
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  // The server has it too, however slow it is: a log out asks first about what it does not have yet (outbox.spec.js)
  await expect(rowsWith(page, 'Lunch e2e')).not.toHaveAttribute('data-saving');
  await expect(rowsWith(page, 'Waiting to sync')).toHaveCount(0);

  // 5. The Dashboard numbers changed
  await goTo(page, 'Dashboard');
  await expect(page.getByTestId('stat-expense')).toHaveText(/^185,000\s₫$/);
  await expect(page.getByTestId('stat-net')).toHaveText(/185,000\s₫/);

  // 6. Log out: a visitor on "/" lands on the landing page, and any other protected page sends us to the login page
  await logOut(page);
  await expect(page).toHaveURL(/\/welcome$/);

  await page.goto('/transactions');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
