import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openDemo } from './helpers/account.js';
import { openFilters } from './helpers/controls.js';
import { openMore } from './helpers/device.js';
import { openEntry } from './helpers/entry.js';
import { settingsLine } from './helpers/settings.js';
import { waitUntilStill } from './helpers/still.js';

// Accessibility check with axe-core. Every page below must have no violation of impact "serious" or "critical"
// (labels, color contrast, alt text, button names, heading order, ...). The signed-in pages use the demo account, which has data.

const LEVELS = ['serious', 'critical'];

// A readable list of what axe found, so a failure says which element to fix
function describeViolations(violations) {
  return violations
    .map((v) => `${v.impact} ${v.id}: ${v.help}\n${v.nodes.map((n) => `    ${n.target.join(' ')}\n    ${n.failureSummary?.split('\n').slice(0, 3).join(' | ')}`).join('\n')}`)
    .join('\n');
}

async function expectNoSeriousViolations(page) {
  // Animations (count-up, reveal) change colors and opacity while they run, which would give false contrast results
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await waitUntilStill(page);
  // Every rule runs. Only the list of all elements that are fine is left out, which takes a long time to write on a full page.
  const axe = new AxeBuilder({ page }).options({ resultTypes: ['violations'] }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  const { violations } = await axe.analyze();
  const serious = violations.filter((v) => LEVELS.includes(v.impact));
  expect(serious, describeViolations(serious)).toEqual([]);
}

test.describe('public pages', () => {
  test('Welcome', async ({ page }) => {
    await page.goto('/welcome');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('Welcome in dark theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/welcome');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('Login', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back', level: 1 })).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  for (const [name, path, heading = name] of [
    ['About', '/about'],
    ['Privacy', '/privacy'],
    ['Terms', '/terms'],
    ['Register', '/register', 'Open a book of your own'],
    ['Forgot password', '/forgot-password', 'Reset your password'],
    ['Reset link', '/reset-password', 'Reset your password'],
    ['Page not found', '/this-page-does-not-exist', 'Lost'],
  ]) {
    test(name, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      await expectNoSeriousViolations(page);
    });
  }
});

test.describe('signed-in pages (demo account)', () => {
  const pages = [
    { name: 'Dashboard', path: '/', heading: 'Dashboard' },
    { name: 'Transactions', path: '/transactions', heading: 'Transactions' },
    { name: 'Budgets', path: '/budgets', heading: 'Budgets' },
    { name: 'Wallets', path: '/wallets', heading: 'Wallets' },
    { name: 'Savings', path: '/savings', heading: 'Savings' },
    { name: 'Debts', path: '/debts', heading: 'Debts' },
    { name: 'Reports', path: '/reports', heading: 'Reports' },
    { name: 'Reports > Yearly', path: '/reports?tab=yearly', heading: 'Reports' },
    { name: 'Reports > Calendar', path: '/reports?tab=calendar', heading: 'Reports' },
    { name: 'Categories', path: '/categories', heading: 'Categories' },
    { name: 'Recurring', path: '/recurring', heading: 'Recurring' },
    { name: 'Notifications', path: '/notifications', heading: 'Notifications' },
    { name: 'Settings', path: '/settings', heading: 'Settings' },
  ];

  for (const { name, path, heading } of pages) {
    for (const theme of ['dark', 'light']) {
      test(`${name}, ${theme}`, async ({ page }) => {
        await openDemo(page);
        await page.goto(path);
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
        // Only this browser tab changes: the demo account is shared
        await page.evaluate((chosen) => document.documentElement.setAttribute('data-theme', chosen), theme);
        await expectNoSeriousViolations(page);
      });
    }
  }
});

// The light of the day behind the head of a page: its words are read at every hour
test.describe('every hour of the valley', () => {
  for (const hour of ['06:30', '12:00', '17:45', '22:00']) {
    test(`Dashboard, Savings and Settings at ${hour}`, async ({ page }) => {
      test.slow(); // three pages, each looked through by axe
      const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
      await page.clock.setFixedTime(new Date(`${today}T${hour}:00+07:00`));
      await page.emulateMedia({ colorScheme: 'light' });
      await openDemo(page);
      for (const path of ['/', '/savings', '/settings']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
        await expectNoSeriousViolations(page);
      }
    });
  }
});

// What the demo account cannot open: the Admin page, and the dialogs of its own password and of the end of the account
test('signed-in pages (admin account)', async ({ page }) => {
  test.slow();
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@e2e.test');
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  const inBothThemes = async () => {
    for (const theme of ['dark', 'light']) {
      await page.evaluate((chosen) => document.documentElement.setAttribute('data-theme', chosen), theme);
      await expectNoSeriousViolations(page);
    }
  };

  await page.goto('/admin');
  await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
  await inBothThemes();

  await page.goto('/settings');
  for (const [line, title] of [['Password', 'Change password'], ['Danger zone', 'Danger zone']]) {
    await settingsLine(page, line).getByRole('button').click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await inBothThemes();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test.describe('what opens over a page', () => {
  test('the sheet of the menu and the search', async ({ page }) => {
    await openDemo(page);
    await openMore(page);
    await expectNoSeriousViolations(page);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('more')).toBeHidden();
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('command-input')).toBeFocused();
    await expectNoSeriousViolations(page);
  });

  test('a list with more options than fit on the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 360 });
    await page.goto('/login');
    await page.getByTestId('language-select').click();
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    await expect.poll(() => list.evaluate((box) => box.scrollHeight > box.clientHeight)).toBe(true);
    await expectNoSeriousViolations(page);
  });

  test('the filters of the transactions', async ({ page }) => {
    await openDemo(page);
    await page.goto('/transactions');
    await openFilters(page);
    await expectNoSeriousViolations(page);
  });

  test('the entry sheet and the details of a transaction, dark and light', async ({ page }) => {
    await openDemo(page);
    await page.goto('/transactions');
    const sheet = await openEntry(page);
    await expectNoSeriousViolations(page);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    await page.getByRole('button', { name: /^Open details of/ }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test.describe('for somebody who has not seen the tour', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('the tour', async ({ page }) => {
      await openDemo(page);
      await expect(page.getByTestId('tour')).toBeVisible();
      await expectNoSeriousViolations(page);
    });
  });
});

test('the landing page has a visible focus ring on its actions, and a sensible heading order', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Heading order: one h1, then h2 sections, h3 inside them, never a skipped level
  const levels = await page.locator('h1, h2, h3, h4').evaluateAll((nodes) => nodes.map((node) => Number(node.tagName[1])));
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  levels.forEach((level, i) => {
    if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
  });

  // Tab to the first button/link of the hero: it must show an outline or a ring (focus-visible)
  const demo = page.getByRole('button', { name: 'Try the demo' });
  await demo.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(demo).toBeFocused();
  const ring = await demo.evaluate((el) => {
    const style = getComputedStyle(el);
    return { outlineStyle: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth), shadow: style.boxShadow };
  });
  expect(ring.outlineStyle !== 'none' && ring.outlineWidth > 0 ? true : ring.shadow !== 'none').toBe(true);
});
