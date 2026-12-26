import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { PAGES } from './helpers/pages.js';
import { waitUntilStill } from './helpers/still.js';

// A finger needs 44px. What counts is the place that takes the press, not what is drawn: a small round button may have a
// larger area around it. So every control is pressed (in thought) 21px away from its middle, to all four sides.
// Two controls that stand closer than that share the space between them, which is what WCAG 2.5.8 allows from 24px on:
// a point that hits another control is not a miss, as long as each keeps 24px of its own.
const tooSmall = (page) =>
  page.evaluate(() => {
    const CONTROLS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="slider"], [role="switch"], [role="tab"]';
    const isControl = (element) => element?.closest(`${CONTROLS}, label`);
    const isInText = (element) => getComputedStyle(element).display === 'inline';
    // A press anywhere in the row of a transaction does what its title does
    const largerSelf = (control) => (control.getAttribute('aria-label')?.startsWith('Open details of ') ? control.closest('[data-testid="transaction-row"]') : null);

    function problemOf(control) {
      control.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const box = control.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const hits = (dx, dy) => {
        const [atX, atY] = [x + dx, y + dy];
        if (atX < 0 || atY < 0 || atX >= innerWidth || atY >= innerHeight) return 'edge';
        const found = document.elementFromPoint(atX, atY);
        if (control.contains(found) || (control.labels && [...control.labels].some((label) => label.contains(found)))) return 'self';
        if (isControl(found)) return 'other';
        return largerSelf(control)?.contains(found) ? 'self' : 'nothing';
      };
      if (hits(0, 0) !== 'self') return null; // under something else: a closed panel, a bar
      const sides = [[-21, 0], [21, 0], [0, -21], [0, 21]];
      const near = [[-11, 0], [11, 0], [0, -11], [0, 11]];
      const misses = sides.some(([dx, dy]) => hits(dx, dy) === 'nothing') || near.some(([dx, dy]) => !['self', 'edge'].includes(hits(dx, dy)));
      const name = control.getAttribute('aria-label') ?? control.textContent.trim().slice(0, 40);
      return misses ? `${control.tagName.toLowerCase()} "${name}" ${Math.round(box.width)} x ${Math.round(box.height)}` : null;
    }

    return [...new Set(
      [...document.querySelectorAll(CONTROLS)]
        .filter((control) => control.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !control.closest('[inert]') && !isInText(control))
        .map(problemOf)
        .filter(Boolean)
    )];
  });

const SCREENS = [...PAGES, { link: 'Calendar', path: '/reports?tab=calendar' }, { link: 'Profile', path: '/settings/profile' }];

test.beforeEach(() => test.skip(!isPhone(test.info()), 'a finger is only used on a phone'));

for (const { link, path } of SCREENS) {
  test(`${link}: a finger finds every control`, async ({ page }) => {
    await openDemo(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await waitUntilStill(page);
    expect(await tooSmall(page)).toEqual([]);
  });
}

test('the public pages: a finger finds every control', async ({ page }) => {
  for (const path of ['/welcome', '/login', '/register']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await waitUntilStill(page);
    expect(await tooSmall(page), path).toEqual([]);
  }
});
