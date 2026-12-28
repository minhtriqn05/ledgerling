import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { settingsLine } from './helpers/settings.js';
import { waitUntilStill } from './helpers/still.js';

// The guided tour: four short stops, once, and again for whoever asks for it.

// This browser never saw the tour (the other tests start with the key from playwright.config.js)
test.use({ storageState: { cookies: [], origins: [] } });
const tour = (page) => page.getByTestId('tour');

// The tour opens half a second after the page (hooks/useTour.ts): opens the page again and moves its clock past that
async function reloadPastTheStart(page) {
  await page.clock.install();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await page.clock.fastForward(2000);
}

test('opens on the first sign-in, goes through its steps and does not come back after Done', async ({ page }, testInfo) => {
  await register(page, testInfo, 'tour');
  await expect(tour(page)).toBeVisible();

  const titles = ['Write an entry', 'Set money aside', 'Find anything', 'Everything else'];
  for (let index = 0; index < titles.length; index += 1) {
    await expect(tour(page).getByRole('heading', { name: titles[index] })).toBeVisible();
    await expect(tour(page)).toContainText(`Step ${index + 1} of 4`);
    // The hole in the dark sits right on the element, also in the bar of a phone
    await expect(tour(page).locator('span[aria-hidden="true"]').first()).toHaveCSS('box-shadow', /200|px/);
    await tour(page).getByRole('button', { name: index === titles.length - 1 ? 'Done' : 'Next' }).click();
  }

  await expect(tour(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('ledgerling.tourSeen'))).toBe('1');
  await reloadPastTheStart(page);
  await expect(tour(page)).toHaveCount(0);
});

test('Skip closes it for good, and Settings opens it again', async ({ page }, testInfo) => {
  await register(page, testInfo, 'skip');
  await tour(page).getByRole('button', { name: 'Skip' }).click();
  await expect(tour(page)).toHaveCount(0);

  await reloadPastTheStart(page);
  await expect(tour(page)).toHaveCount(0);

  await page.goto('/settings');
  await settingsLine(page, 'A look around').getByRole('button').click();
  await expect(tour(page).getByRole('heading', { name: 'Write an entry' })).toBeVisible();

  // Escape skips too; Back goes one step back
  await tour(page).getByRole('button', { name: 'Next' }).click();
  await expect(tour(page).getByRole('heading', { name: 'Set money aside' })).toBeVisible();
  await tour(page).getByRole('button', { name: 'Back' }).click();
  await expect(tour(page).getByRole('heading', { name: 'Write an entry' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tour(page)).toHaveCount(0);
});

test('stays inside the window on every step', async ({ page }, testInfo) => {
  await register(page, testInfo, 'fit');
  const size = page.viewportSize();
  for (let index = 0; index < 4; index += 1) {
    const card = tour(page).locator('h2').locator('..');
    await expect(card).toBeVisible();
    // The card moves for a moment: read it once it stopped
    await waitUntilStill(page);
    const box = await card.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await tour(page).getByRole('button', { name: index === 3 ? 'Done' : 'Next' }).click();
  }
});
