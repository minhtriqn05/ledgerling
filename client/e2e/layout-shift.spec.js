import { expect, test } from '@playwright/test';
import { PASSWORD, keepTheCode, openDemo } from './helpers/account.js';
import { forgetKept } from './helpers/kept.js';
import { PAGES } from './helpers/pages.js';
import { waitUntilStill } from './helpers/still.js';

// Nothing on the screen may jump while a page loads (Cumulative Layout Shift, the number Lighthouse reports).
// The device keeps nothing of the account and the answers of the API are held back for a moment, so every page shows first
// what it draws without its numbers, like on a slow phone.

const SLOW_API_MS = 900;
// Lighthouse calls everything under 0.1 good. Here the place of every number is kept, so next to nothing may move.
const LARGEST_SHIFT = 0.02;
const REPORTS = ['/reports?tab=yearly', '/reports?tab=calendar'].map((path) => ({ link: 'Reports', path }));

const answerSlowly = (page) =>
  page.route('**/api/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SLOW_API_MS));
    await route.continue().catch(() => {}); // the page was left before
  });

test.beforeEach(async ({ page }) => {
  // Adds up every layout shift that was not caused by the person (typing, clicking)
  await page.addInitScript(() => {
    window.__layoutShift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__layoutShift += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
});

const layoutShift = (page) => page.evaluate(() => window.__layoutShift);

test('no page jumps while its data arrives', async ({ page }) => {
  test.setTimeout(120000);
  await openDemo(page);
  await answerSlowly(page);

  for (const { link, path } of [...PAGES, ...REPORTS]) {
    await forgetKept(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { name: link, level: 1 })).toBeVisible();
    // Also the last pieces: counters and charts
    await waitUntilStill(page);
    expect.soft(await layoutShift(page), path).toBeLessThan(LARGEST_SHIFT);
  }
});

test('the Dashboard of somebody who has just signed up does not jump either', async ({ page }, testInfo) => {
  await page.goto('/register');
  await page.getByLabel('Name').fill('New Person');
  await page.getByLabel('Email').fill(`e2e-still-${testInfo.project.name}-${crypto.randomUUID().slice(0, 13)}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await answerSlowly(page);
  await page.getByRole('button', { name: 'Create account' }).click();
  await keepTheCode(page);

  // The first steps are there before the first number is
  const firstSteps = page.getByTestId('get-started');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  // Where it belongs, whatever the page still does to come in
  const place = () =>
    firstSteps.evaluate((element) => {
      let top = 0;
      for (let at = element; at; at = at.offsetParent) top += at.offsetTop;
      return top;
    });
  const top = await place();
  await page.evaluate(() => {
    window.__layoutShift = 0;
  });
  await waitUntilStill(page);
  expect(await place()).toBe(top);
  expect(await layoutShift(page)).toBeLessThan(LARGEST_SHIFT);
});

// The large numbers that stand on more than one line, or reach out of their box
const brokenNumbers = (page) =>
  page.locator('main [data-testid^="stat-"]:is(strong)').evaluateAll((numbers) => {
    const broken = (number) => number.offsetHeight > parseFloat(getComputedStyle(number).lineHeight) * 1.5 || number.scrollWidth > number.clientWidth + 1;
    return numbers.filter(broken).map((number) => number.textContent);
  });

test('a large balance that counts up to a new number keeps its line', async ({ page }) => {
  test.slow(); // the Dashboard is opened four times
  await openDemo(page);
  const show = (available) =>
    page.route('**/api/dashboard*', async (route) => {
      const answer = await route.fetch();
      const body = await answer.json();
      const { summary } = body.data;
      Object.assign(summary, { totalExpense: available, balance: -available });
      Object.assign(summary.accounts, { available, balance: available + summary.accounts.saved });
      await route.fulfill({ response: answer, json: body });
    });

  // The widest and the narrowest digits
  for (const available of [1_888_888_888, 1_711_111_111, 1_888_888_888]) {
    await page.unrouteAll({ behavior: 'wait' });
    await show(available);
    await page.goto('/');
    await expect(page.getByTestId('stat-available')).toContainText(available.toLocaleString('en-US'));
    await waitUntilStill(page);
    expect.soft(await layoutShift(page), String(available)).toBeLessThan(LARGEST_SHIFT);
    expect.soft(await brokenNumbers(page), String(available)).toEqual([]);
  }
});
