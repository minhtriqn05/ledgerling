import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { isPhone, openMenuIfNeeded } from './helpers/device.js';
import { waitUntilStill } from './helpers/still.js';

// What makes the app feel like one: where things go when something opens, what a screen reader hears, what comes on paper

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

test('the amount of a row goes to the details, and the title of a card to its page', async ({ page }, testInfo) => {
  await watchTransitions(page);
  await openDemo(page);

  const card = page.locator('[data-card]').filter({ has: page.getByRole('heading', { name: 'Recent transactions' }) });
  await card.getByRole('button', { name: 'View all' }).click();
  await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
  await expect.poll(() => carried(page)).toEqual([[['Recent transactions'], ['Transactions']]]);

  const row = page.getByTestId('transaction-row').nth(2);
  const amount = await row.locator('[data-hue]').first().textContent();
  await row.getByRole('button', { name: /details/i }).click();
  await expect(page.locator('[data-details-amount]')).toHaveText(amount);
  await expect.poll(() => carried(page)).toHaveLength(2);
  expect((await carried(page))[1][0]).toEqual([amount]);

  // Nothing keeps the name, or the next one would not move
  await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
  if (!isPhone(testInfo)) return;
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a screen reader hears the name of the page that opens', async ({ page }) => {
  await openDemo(page);
  await openMenuIfNeeded(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Wallets' }).first().click();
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
