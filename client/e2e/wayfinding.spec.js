import { expect, test } from '@playwright/test';
import { PASSWORD, apiCall, register } from './helpers/account.js';
import { isPhone, openMore } from './helpers/device.js';
import { rowsWith } from './helpers/entry.js';
import { PAGES } from './helpers/pages.js';
import { settingsLine } from './helpers/settings.js';
import { waitUntilStill } from './helpers/still.js';

// Where am I, and how do I get back: the menu marks the open page, the name of the app leads to the Dashboard, and an address with a
// part of a page opens at that part.

test('every page says its name, in its heading and in the tab, and the menu marks it', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'every');

  for (const { link, path } of PAGES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(link);
    await expect(page, path).toHaveTitle(`${link} · Ledgerling`);
    // The pages without a place of their own in the menu are behind "More"
    const marked = page.getByRole('link', { name: link, exact: true }).and(page.locator('[aria-current="page"]')).filter({ visible: true });
    if ((await marked.count()) === 0) await openMore(page);
    await expect(marked.first(), path).toBeVisible();
  }
});

test('the name of the app leads to the Dashboard, and Settings to the landing page', async ({ page }, testInfo) => {
  await register(page, testInfo, 'home');

  for (const path of ['/budgets', '/settings/security']) {
    await page.goto(path);
    await page.getByTestId('menu-logo').click();
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    await expect(page, path).toHaveURL(/\/$/);
  }

  await page.goto('/settings');
  await settingsLine(page, 'Welcome page').getByRole('button').click();
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { name: 'Where did all the money go?', level: 1 })).toBeVisible();
  // Somebody who is signed in goes back to the app from there
  await expect(page.getByRole('link', { name: 'Log in' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Create a free account' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open app' }).first().click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});

test('the report that is open is in the address, and the way back goes through them', async ({ page }, testInfo) => {
  await register(page, testInfo, 'reports');
  await page.goto('/reports');
  const kind = (name) => page.getByRole('group', { name: 'Report type' }).getByRole('button', { name, exact: true });
  await expect(kind('Month')).toHaveAttribute('aria-pressed', 'true');

  await kind('Year').click();
  await expect(page).toHaveURL(/tab=yearly/);
  await kind('Calendar').click();
  await expect(page).toHaveURL(/tab=calendar/);

  // The address alone opens the same report
  await page.reload();
  await expect(kind('Calendar')).toHaveAttribute('aria-pressed', 'true');
});

test('an address with a part of Settings opens the page at that part', async ({ page }, testInfo) => {
  await register(page, testInfo, 'settings');
  for (const [section, title] of [
    ['profile', 'Account'],
    ['notifications', 'Phone notifications'],
    ['data', 'Data'],
  ]) {
    await page.goto(`/settings/${section}`);
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeAttached();
    const heading = page.getByRole('heading', { name: title, level: 2, exact: true });
    await expect(heading, section).toBeInViewport();
    // Also once the page has come to rest, and not behind the menu that floats over it
    await waitUntilStill(page);
    const { y, height } = await heading.boundingBox();
    const menu = await page.getByTestId('menu').boundingBox();
    expect(y, section).toBeGreaterThan(menu.y + menu.height);
    expect(y + height, section).toBeLessThan(page.viewportSize().height / 2);
  }
});

test('the old address of the accounts leads to the Admin page, for an admin', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@e2e.test');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

  await page.goto('/admin/users');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Admin', level: 1 })).toBeVisible();
});

test('the details of a transaction close and leave the list as it was, with its filter', async ({ page }, testInfo) => {
  await register(page, testInfo, 'details');
  const food = (await apiCall(page, 'GET', '/categories')).find((c) => c.name === 'Food');
  await apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount: 45000, note: 'Pho' });

  await page.goto('/transactions?kind=expense');
  await rowsWith(page, 'Pho').getByRole('button', { name: /^Open details/ }).click();
  const details = page.getByRole('dialog', { name: 'Pho' });
  await expect(details).toBeVisible();
  await details.getByRole('button', { name: 'Close' }).click();
  await expect(details).toBeHidden();

  await expect(page).toHaveURL(/\/transactions\?.*kind=expense/);
  await expect(page.getByRole('button', { name: 'Expense', exact: true, pressed: true })).toBeVisible();
  await expect(rowsWith(page, 'Pho')).toHaveCount(1);
});

test('the menu keeps every control on the screen, on a tablet and on a low laptop, also in German', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The sizes of the wide layout');
  await register(page, testInfo, 'menu');
  await page.evaluate(() => localStorage.setItem('ledgerling.language', 'de'));
  for (const size of [{ width: 820, height: 1180 }, { width: 1000, height: 700 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await page.goto('/reports');
    const controls = page.getByTestId('menu').or(page.getByTestId('bottom-bar')).locator('a, button').filter({ visible: true });
    await expect(controls.first()).toBeVisible();
    const boxes = await controls.evaluateAll((all) =>
      all.map((control) => {
        const { left, right, top, bottom } = control.getBoundingClientRect();
        return { name: control.textContent.trim() || control.getAttribute('aria-label'), left, right, top, bottom, cut: control.scrollWidth > control.clientWidth + 1 };
      })
    );
    const label = `${size.width}x${size.height}`;
    for (const box of boxes) {
      expect(box.left >= 0 && box.right <= size.width && box.top >= 0 && box.bottom <= size.height, `${label}: ${box.name}`).toBe(true);
      expect(box.cut, `${label}: ${box.name} is cut`).toBe(false);
    }
    const covers = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const overlaps = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => covers(a, b)).map((b) => `${a.name} over ${b.name}`));
    expect(overlaps, label).toEqual([]);
  }
});
