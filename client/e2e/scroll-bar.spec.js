import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { waitUntilStill } from './helpers/still.js';

// On Windows the scroll bar of a page takes room. Playwright hides it, so what happens to that room is never seen: here it
// is shown.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const places = (page) =>
  page.evaluate(() =>
    ['h1', 'header', 'aside', 'main', 'main button'].map((selector) => {
      const { x, width } = document.querySelector(selector).getBoundingClientRect();
      return `${selector}: ${x.toFixed(1)} ${width.toFixed(1)}`;
    })
  );

test('nothing on the page moves when a dialog or a drawer opens over it', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The scroll bar of a phone lies over the page');
  await openDemo(page);
  await page.goto('/transactions');
  await waitUntilStill(page);
  const before = await places(page);
  expect(await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth), 'the scroll bar').toBeGreaterThan(0);

  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog', { name: 'Quick add' });
  await expect(dialog).toBeVisible();
  expect(await places(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: /^Open details of/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Transaction details' })).toBeVisible();
  expect(await places(page)).toEqual(before);
});
