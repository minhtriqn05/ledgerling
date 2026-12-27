import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { speakLongTexts } from './helpers/longTexts.js';
import { PAGES } from './helpers/pages.js';
import { waitUntilStill } from './helpers/still.js';

// Every page with texts that are 40% longer: nothing makes the page scroll sideways, and no button, tab or title is cut or
// leaves its box. The narrow width is also what somebody sees who has enlarged the page to 200% on a small laptop.

const sideways = (page) => page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);

// Words somebody has to read whole. A line that ends in "..." on purpose is not one of them. A small button is larger for a finger
// than it looks (an empty ::after): only its words count, not that.
const cutWords = (page) =>
  page.evaluate(() => {
    function wordsLeave(element) {
      const frame = element.getBoundingClientRect();
      const words = document.createTreeWalker(element, window.NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (words.nextNode()) {
        if (!words.currentNode.textContent.trim()) continue;
        range.selectNodeContents(words.currentNode);
        if ([...range.getClientRects()].some(({ left, right }) => left < frame.left - 1 || right > frame.right + 1)) return true;
      }
      return false;
    }
    return [...document.querySelectorAll('button, h1, h2, h3, th, label, [role="tab"]')]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }) && element.textContent.trim())
      .filter((element) => getComputedStyle(element).textOverflow !== 'ellipsis' && getComputedStyle(element).display !== 'inline')
      .filter((element) => element.scrollWidth > element.clientWidth + 1 && wordsLeave(element))
      .map((element) => `${element.tagName} "${element.textContent.trim().slice(0, 60)}" ${element.scrollWidth} > ${element.clientWidth}`);
  });

async function expectRoom(page) {
  await waitUntilStill(page);
  expect(await sideways(page), 'the page scrolls sideways').toBeLessThanOrEqual(1);
  expect(await cutWords(page)).toEqual([]);

  // The narrowest screen the guidelines ask for (a window of 1280px at 400%)
  await page.setViewportSize({ width: 320, height: 640 });
  await waitUntilStill(page);
  expect(await sideways(page), 'the page scrolls sideways at 320px').toBeLessThanOrEqual(1);
}

for (const path of ['/welcome', '/login', '/register']) {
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
