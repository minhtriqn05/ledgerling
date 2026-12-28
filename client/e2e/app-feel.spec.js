import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { goTo } from './helpers/device.js';
import { waitUntilStill } from './helpers/still.js';

// What makes the app feel like one: where a title goes when its page opens, what a screen reader hears, what comes on paper

const carried = (page) => page.evaluate(() => window.carried);

// Writes down what the browser was asked to move, and lets it do so
async function watchTransitions(page) {
  await page.addInitScript(() => {
    window.carried = [];
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    const named = () => [...document.querySelectorAll('[style*="view-transition-name"]')].map((element) => element.textContent);
    document.startViewTransition = (update) => {
      const before = named();
      return start(async () => {
        await update();
        window.carried.push([before, named()]);
      });
    };
  });
}

test('the title of a part of the Dashboard goes to the top of the page it leads to', async ({ page }) => {
  await watchTransitions(page);
  await openDemo(page);
  // Once there and back: a page whose code is still on its way when somebody presses simply opens
  await goTo(page, 'Transactions');
  await goTo(page, 'Dashboard');
  await waitUntilStill(page);

  await page.getByRole('region', { name: 'Just added' }).getByRole('button', { name: 'View all' }).click();
  await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
  // The head of that page begins with the month
  const month = new Date().toLocaleString('en-US', { month: 'long', timeZone: 'Asia/Ho_Chi_Minh' });
  await expect.poll(() => carried(page)).toEqual([[['Just added'], [month]]]);

  // Nothing keeps the name, or the next one would not move
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
});

// Safari once stopped drawing words over a moving picture after a long scroll: the element was there, its letters were not
test('the numbers over the landscape are still drawn after a scroll to the end and back', { tag: '@smoke' }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDemo(page);
  for (const [path, name] of [['/', 'Dashboard'], ['/savings', 'Savings']]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await waitUntilStill(page);
    const numbers = page.locator('[data-number], [data-balance] dd');
    await expect(numbers.first()).toBeInViewport();
    const drawn = async () => Promise.all((await numbers.all()).slice(0, 3).map((number) => number.screenshot()));
    const before = await drawn();

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(numbers.first()).not.toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await waitUntilStill(page);
    const after = await drawn();
    expect(before.length).toBeGreaterThan(1);
    expect(after.map((image, i) => image.equals(before[i])), path).toEqual(before.map(() => true));
  }
});

test('a screen reader hears the name of the page that opens', async ({ page }) => {
  await openDemo(page);
  await goTo(page, 'Wallets');
  await expect(page.getByTestId('page-name')).toHaveText('Wallets · Ledgerling');
});

test('the monthly report fits on A4 paper, without the frame of the app', async ({ page }) => {
  await openDemo(page);
  await page.goto('/reports');
  await waitUntilStill(page);
  // The width of A4 without its margins
  await page.setViewportSize({ width: 703, height: 1016 });
  await page.emulateMedia({ media: 'print' });
  await waitUntilStill(page);

  const wider = await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
  expect(wider).toBeLessThanOrEqual(1);
  const fixed = await page.evaluate(() =>
    [...document.body.querySelectorAll('*')]
      .filter((element) => getComputedStyle(element).position === 'fixed' && element.checkVisibility() && element.offsetHeight > 1)
      .map((element) => element.className)
  );
  expect(fixed, 'a bar over the paper').toEqual([]);
});
