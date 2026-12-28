import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { PAGES } from './helpers/pages.js';
import { cutWords, sideways } from './helpers/room.js';
import { waitUntilStill } from './helpers/still.js';

// A phone on which somebody made all letters 30% larger: the browser draws them larger than written and leaves everything else as it
// is. Nothing leaves its box, and the digits of a number that rolls into place still stand on their line.
test.skip(({ isMobile }) => !isMobile, 'only the browser of a phone makes letters larger');

async function enlargeLetters(page) {
  await page.addStyleTag({ content: 'html { -webkit-text-size-adjust: 130% !important; text-size-adjust: 130% !important }' });
  await page.evaluate(() => window.dispatchEvent(new Event('resize'))); // the app measures again when the window changes
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--text-scale'))).toBe('1.300');
}

// The digits whose reel does not show exactly the line of that digit
const digitsBesideTheirLine = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-number] [style*="--digit"]')]
      .filter((reel) => {
        const line = reel.parentElement.getBoundingClientRect();
        const digit = reel.children[Number(reel.style.getPropertyValue('--digit'))].getBoundingClientRect();
        return Math.abs(digit.top - line.top) > 1 || Math.abs(digit.height - line.height) > 1;
      })
      .map((reel) => reel.style.cssText)
  );

for (const { link, path } of PAGES) {
  test(`${link} has room for letters that are 30% larger`, async ({ page }) => {
    await openDemo(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { name: link, level: 1 })).toBeVisible();
    await enlargeLetters(page);

    for (const width of [412, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await waitUntilStill(page);
      expect(await sideways(page), `the page scrolls sideways at ${width}px`).toBeLessThanOrEqual(1);
      expect(await cutWords(page), `${width}px`).toEqual([]);
      expect(await digitsBesideTheirLine(page), `${width}px`).toEqual([]);
    }
  });
}
