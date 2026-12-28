import { expect, test } from '@playwright/test';

// What moves without end on the public pages must stay cheap for the GPU of a big screen: nothing is blurred, the slow turn of the
// logo goes in small steps (30 changes a second, not one at every refresh), and out of the window it waits.
// The film behind the landing page draws only while somebody scrolls or moves the pointer, and a few seconds after.

// The slow turn of the coin: the logo's coin (data-testid="logo-coin") holds the tilt, which holds the turn
const turnOf = (page, part) => page.locator(`${part} [data-testid="logo-coin"] > span > span`);
const turnState = (turn) => turn.evaluate((span) => span.getAnimations()[0]?.playState);

test('nothing on the landing page is blurred, and the slow turn of the logo goes in small steps', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const blurred = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((element) => ['', '::before', '::after'].some((part) => getComputedStyle(element, part).filter.includes('blur(')))
      .map((element) => element.className)
  );
  expect(blurred).toEqual([]);
  await expect(turnOf(page, 'footer')).toHaveCSS('animation-timing-function', /^steps\(/);
});

test('the logo of the footer waits while it is out of the window and goes on when it comes back', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const turn = turnOf(page, 'footer');
  await expect.poll(() => turnState(turn)).toBe('paused');

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => turnState(turn)).toBe('running');
});

test('the film rests when nobody touches the page', async ({ page }) => {
  // Counts the frames that are asked for. The computers that run the tests may have no graphics card: the film plays here all the same.
  await page.addInitScript(() => {
    const extension = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function getExtension(name) {
      return name === 'WEBGL_debug_renderer_info' ? null : extension.call(this, name);
    };
    window.asked = 0;
    const ask = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      window.asked += 1;
      return ask(callback);
    };
  });
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 200);

  await expect(page.locator('canvas')).toBeAttached({ timeout: 25000 });

  const askedIn = async (ms) => {
    const before = await page.evaluate(() => window.asked);
    await page.waitForTimeout(ms);
    return (await page.evaluate(() => window.asked)) - before;
  };
  await expect.poll(() => askedIn(1000), { timeout: 25000 }).toBeLessThanOrEqual(1);
});
