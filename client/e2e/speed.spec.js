import { expect, test } from '@playwright/test';
import { apiCall, openDemo, register } from './helpers/account.js';
import { isPhone, openMenuIfNeeded } from './helpers/device.js';
import { keptAnswers } from './helpers/kept.js';
import { PAGES } from './helpers/pages.js';
import { waitUntilStill } from './helpers/still.js';

// What makes the app feel quick, as things that can be counted: how often a page asks the API, how much there is to draw, and
// what is on the screen before the API has answered. The times themselves depend on the computer, so `npm run perf` measures them, not the CI.

// The questions to the API from now on, without the check of the session and the wake-up call. Reading empties the list.
function countQuestions(page) {
  let questions = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/') && !['/api/auth/me', '/api/health'].includes(path)) questions.push(`${request.method()} ${path}`);
  });
  return function take() {
    const taken = questions;
    questions = [];
    return taken;
  };
}

async function openFromMenu(page, link) {
  await openMenuIfNeeded(page);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: link }).click();
  await expect(page.getByRole('heading', { name: link, level: 1 })).toBeVisible();
}

async function categoryId(page, type) {
  const categories = await apiCall(page, 'GET', '/categories');
  return categories.find((category) => category.type === type)._id;
}

// More elements than this on one page are what Lighthouse calls too many
const MOST_ELEMENTS = 1400;

for (const { name, open } of [
  { name: 'a new account', open: (page, testInfo) => register(page, testInfo, 'questions') },
  { name: 'an account with months of data', open: openDemo },
]) {
  test(`every page of ${name} opens with at most two questions to the API, and with few elements`, async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await open(page, testInfo);
    await waitUntilStill(page);
    const questions = countQuestions(page);

    for (const { link, path } of PAGES) {
      questions();
      await page.goto(path);
      await expect(page.getByRole('heading', { name: link, level: 1 })).toBeVisible();
      await waitUntilStill(page);
      expect(questions().length, `questions of ${link}`).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.querySelectorAll('*').length), `elements of ${link}`).toBeLessThan(MOST_ELEMENTS);
    }
  });
}

test('a page that was seen before asks nothing when it opens again', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'again');
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'live');
  for (const { link } of PAGES) {
    await openFromMenu(page, link);
    await waitUntilStill(page);
  }

  const questions = countQuestions(page);
  for (const { link } of PAGES) await openFromMenu(page, link);
  await waitUntilStill(page);
  expect(questions()).toEqual([]);
});

test('while the server is asleep the app opens with the numbers of last time, and shows the new ones once it is awake', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no number that runs to its new value
  await register(page, testInfo, 'asleep');
  const salary = { type: 'income', categoryId: await categoryId(page, 'income'), note: 'Salary' };
  const income = page.locator('article', { hasText: 'Total income' }).first();
  await apiCall(page, 'POST', '/transactions', { ...salary, amount: 5000000 });
  await expect(income).toContainText('5,000,000');
  await expect.poll(() => keptAnswers(page)).toEqual(expect.arrayContaining(['me', 'summary', 'wallets']));

  let wake;
  const awake = new Promise((resolve) => {
    wake = resolve;
  });
  await page.route('**/api/**', async (route) => {
    await awake;
    await route.continue().catch(() => {}); // the page was left before
  });
  await apiCall(page, 'POST', '/transactions', { ...salary, amount: 1000000 });
  await page.reload();
  await expect(income).toContainText('5,000,000');
  await expect(page.getByText('Updating')).toBeVisible();

  wake();
  await expect(income).toContainText('6,000,000');
  await expect(page.getByText('Updating')).toBeHidden();
});

test('a new transaction is in the list before the server has answered', async ({ page }, testInfo) => {
  await register(page, testInfo, 'at-once');
  await page.goto('/transactions');
  await expect(page.getByRole('heading', { name: /^No transactions in / })).toBeVisible();

  let answer;
  const answered = new Promise((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/transactions', async (route) => {
    if (route.request().method() === 'POST') await answered;
    await route.continue();
  });
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog', { name: 'Quick add' });
  await dialog.getByLabel('Quick text').fill('coffee 35k');
  await dialog.getByRole('button', { name: 'Save transaction' }).click();

  const row = page.getByText('coffee', { exact: true }).filter({ visible: true });
  await expect(row).toBeVisible();
  await expect(dialog).toBeHidden();
  answer();
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  await expect(row).toBeVisible();
});

test('Undo still works after the list was left', async ({ page }, testInfo) => {
  await register(page, testInfo, 'undo-later');
  await apiCall(page, 'POST', '/transactions', { type: 'expense', categoryId: await categoryId(page, 'expense'), amount: 20000, note: 'Lunch' });
  await openFromMenu(page, 'Transactions');
  const row = page.getByText('Lunch').filter({ visible: true });

  if (isPhone(testInfo)) {
    await row.click();
    await page.getByRole('dialog', { name: 'Transaction details' }).getByRole('button', { name: 'Delete', exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Delete Lunch' }).click();
  }
  await expect(row).toHaveCount(0);

  await openFromMenu(page, 'Budgets');
  await page.getByRole('button', { name: 'Undo' }).click();
  await openFromMenu(page, 'Transactions');
  await expect(row).toBeVisible();
});

test('the page scrolls again after the command palette has opened Quick add', async ({ page }, testInfo) => {
  // A low window: the Dashboard of a new account fits on a usual one, and there would be nothing to scroll
  const { width } = page.viewportSize();
  await page.setViewportSize({ width, height: 420 });
  await register(page, testInfo, 'scroll');
  await page.keyboard.press('Control+k');
  await page.getByTestId('command-input').fill('add transaction');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Quick add' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.mouse.move(width * 0.6, 200);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});
