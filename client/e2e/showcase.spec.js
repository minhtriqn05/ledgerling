import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { waitUntilStill } from './helpers/still.js';

// The page with every shared component in every state (src/pages/ShowcasePage.tsx)

for (const theme of ['light', 'dark']) {
  test(`every component in every state is accessible, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('/showcase');
    await expect(page.getByRole('heading', { name: 'Components', level: 1 })).toBeVisible();
    await page.evaluate((chosen) => document.documentElement.setAttribute('data-theme', chosen), theme);
    await waitUntilStill(page);

    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('a high contrast theme of the system still shows what is chosen and what a bar says', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/showcase');
  await waitUntilStill(page);

  const outline = (locator) => locator.evaluate((element) => getComputedStyle(element).outlineStyle);
  const kinds = page.getByRole('group', { name: 'Kind', exact: true });
  expect(await outline(kinds.getByRole('button', { pressed: true }))).toBe('solid');
  expect(await outline(kinds.getByRole('button', { pressed: false }))).toBe('none');

  const colors = await page.getByRole('progressbar', { name: '45%' }).evaluate((bar) => [getComputedStyle(bar.firstElementChild).backgroundColor, getComputedStyle(bar).forcedColorAdjust]);
  expect(colors[1]).toBe('none');
  expect(colors[0]).not.toBe('rgba(0, 0, 0, 0)');
});

test('nothing leaves its place on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/showcase');
  await waitUntilStill(page);
  expect(await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth)).toBeLessThanOrEqual(1);
});
