import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { speakLongTexts } from './helpers/longTexts.js';
import { PAGES } from './helpers/pages.js';
import { cutWords, sideways } from './helpers/room.js';
import { waitUntilStill } from './helpers/still.js';

// Every page with texts that are 40% longer: nothing makes the page scroll sideways, and no button, tab or title is cut or
// leaves its box. The narrow width is also what somebody sees who has enlarged the page to 200% on a small laptop.

async function expectRoom(page) {
  await waitUntilStill(page);
  expect(await sideways(page), 'the page scrolls sideways').toBeLessThanOrEqual(1);
  expect(await cutWords(page)).toEqual([]);

  // The narrowest screen the guidelines ask for (a window of 1280px at 400%)
  await page.setViewportSize({ width: 320, height: 640 });
  await waitUntilStill(page);
  expect(await sideways(page), 'the page scrolls sideways at 320px').toBeLessThanOrEqual(1);
}

for (const path of ['/welcome', '/login', '/register', '/forgot-password', '/reset-password']) {
  test(`${path} has room for texts that are 40% longer`, async ({ page }) => {
    await page.goto('/about');
    const files = await speakLongTexts(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ẫm');
    expect(files()).toBeGreaterThan(0);
    await expectRoom(page);
  });
}

for (const { link, path } of [...PAGES, { link: 'Yearly report', path: '/reports?tab=yearly' }, { link: 'Calendar', path: '/reports?tab=calendar' }]) {
  test(`${link} has room for texts that are 40% longer`, async ({ page }) => {
    await openDemo(page);
    const files = await speakLongTexts(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ẫm');
    expect(files()).toBeGreaterThan(0);
    await expectRoom(page);
  });
}
