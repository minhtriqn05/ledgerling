import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { entrySheet } from './helpers/entry.js';
import { waitUntilStill } from './helpers/still.js';

// On Windows the scroll bar of a page takes room. Playwright hides it, so what happens to that room is never seen: here it
// is shown.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const places = (page) =>
  page.evaluate(() =>
    ['h1', '[data-testid="menu"]', 'main', 'main button', 'main section'].map((selector) => {
      const { x, width } = document.querySelector(selector).getBoundingClientRect();
      return `${selector}: ${x.toFixed(1)} ${width.toFixed(1)}`;
    })
  );

test('nothing on the page moves when a sheet opens over it', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The scroll bar of a phone lies over the page');
  await openDemo(page);
  await page.goto('/transactions');
  await waitUntilStill(page);
  const before = await places(page);
  expect(await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth), 'the scroll bar').toBeGreaterThan(0);

  await page.keyboard.press('n');
  await expect(entrySheet(page)).toBeVisible();
  expect(await places(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(entrySheet(page)).toBeHidden();

  await page.getByRole('button', { name: /^Open details of/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await places(page)).toEqual(before);
});
