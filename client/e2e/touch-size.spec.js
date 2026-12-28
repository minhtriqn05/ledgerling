import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { PAGES } from './helpers/pages.js';
import { waitUntilStill } from './helpers/still.js';

// A finger needs 44px. What counts is the place that takes the press, not what is drawn: a small round button may have a
// larger area around it. So every control is pressed (in thought) at its middle, and from there up and down, left and right, until the
// presses go nowhere: that has to be 44px in both directions.
// Two controls that stand closer than that share the space between them, which is what WCAG 2.5.8 allows from 24px on:
// a point that hits another control is not a miss, as long as each keeps 24px of its own.
const tooSmall = (page) =>
  page.evaluate(() => {
    const CONTROLS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="slider"], [role="switch"], [role="tab"]';
    const isControl = (element) => element?.closest(`${CONTROLS}, label`);
    const isInText = (element) => getComputedStyle(element).display === 'inline';
    // A press anywhere in the row of a transaction does what its title does. The days of a chart are one control: a finger slides over
    // them and reads one after the other (daily-chart.spec.js does it).
    const largerSelf = (control) =>
      control.getAttribute('aria-label')?.startsWith('Open details of ') ? control.closest('[data-testid="transaction-row"]') : control.closest('[role="toolbar"][data-kind="day"]');

    function problemOf(control) {
      control.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const box = control.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const hits = (dx, dy) => {
        const [atX, atY] = [x + dx, y + dy];
        if (atX < 0 || atY < 0 || atX >= innerWidth || atY >= innerHeight) return 'edge';
        const found = document.elementFromPoint(atX, atY);
        if (control.contains(found) || (control.labels && [...control.labels].some((label) => label.contains(found)))) return 'self';
        const larger = largerSelf(control);
        if (isControl(found) && !(larger?.role === 'toolbar' && larger.contains(found))) return 'other';
        if (larger?.contains(found)) return 'self';
        // Of the row of another transaction every place is its title, too
        const row = found?.closest('[data-testid="transaction-row"]');
        return row && !row.contains(control) ? 'other' : 'nothing';
      };
      if (hits(0, 0) !== 'self') return null; // under something else: a closed panel, a bar
      // How many px the presses go on being good ones, from one side of the middle to the other
      const reach = (dx, dy, good) => {
        const oneWay = (sign) => {
          let far = 0;
          while (far < 42 && good.includes(hits(sign * dx * (far + 1), sign * dy * (far + 1)))) far += 1;
          return far;
        };
        return oneWay(1) + oneWay(-1);
      };
      const isWide = (px, ...good) => reach(1, 0, good) >= px && reach(0, 1, good) >= px;
      const misses = !isWide(42, 'self', 'other', 'edge') || !isWide(22, 'self', 'edge');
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
  for (const path of ['/welcome', '/login', '/register', '/forgot-password', '/reset-password']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await waitUntilStill(page);
    expect(await tooSmall(page), path).toEqual([]);
  }
});
