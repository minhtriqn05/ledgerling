import { expect, test } from '@playwright/test';
import { apiCall, openDemo, register } from './helpers/account.js';
import { isPhone } from './helpers/device.js';
import { forgetKept } from './helpers/kept.js';
import { waitUntilStill } from './helpers/still.js';

// The bugs found by the full audit (docs/review/ui-audit.md), one test each, so they cannot
// come back: things drawn over each other, cut words, a page that scrolls sideways, chart tooltips, hover bounce,
// the + button over the end of a page, the server waking up, a page that cannot be downloaded offline.

// Another language for the demo account, set on this device only (the shared demo account keeps none)
async function useLanguage(page, code) {
  await page.evaluate((language) => localStorage.setItem('ledgerling.language', language), code);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', code);
}

const middle = async (locator) => {
  const { left, top, width, height } = await box(locator);
  return { x: left + width / 2, y: top + height / 2 };
};

// The box of an element, or null when it is not on screen
const box = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect();
  return r.width && r.height ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null;
});
const overlap = (a, b) => Boolean(a && b) && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

test.describe('over the page of a phone', () => {
  test('what is said about the connection never runs under the menu or the bar, in Vietnamese and German at 360 px', { tag: '@smoke' }, async ({ page, context }, testInfo) => {
    test.skip(!isPhone(testInfo), 'The phone layout only');
    await page.setViewportSize({ width: 360, height: 780 });
    await openDemo(page);
    for (const language of ['vi', 'de', 'en']) {
      await useLanguage(page, language);
      await expect(page.locator('main h1')).toBeAttached();
      await context.setOffline(true);
      const pill = page.locator('[data-state="offline"]');
      await expect(pill).toBeVisible();
      await waitUntilStill(page);
      const pillBox = await box(pill);
      expect(pillBox.left).toBeGreaterThanOrEqual(0);
      expect(pillBox.right).toBeLessThanOrEqual(360);
      const controls = page.getByTestId('menu').or(page.getByTestId('bottom-bar')).locator('a, button').filter({ visible: true });
      for (const control of await controls.all()) {
        expect(overlap(pillBox, await box(control)), `${language}: the pill runs under a button`).toBe(false);
      }
      // the words are not cut by their box
      expect(await pill.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await context.setOffline(false);
      await expect(pill).toHaveCount(0);
    }
  });

  test('while the page scrolls, the menu stays where it is', async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo), 'The phone layout only');
    await openDemo(page);
    await page.goto('/transactions');
    await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
    await waitUntilStill(page);
    const { top } = await box(page.getByTestId('menu'));
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(async () => Math.abs((await box(page.getByTestId('menu'))).top - top)).toBeLessThan(12);
  });
});

test('Recurring: the switch never covers the date of the next run, at 360 px in Vietnamese and German', { tag: '@smoke' }, async ({ page }) => {
  // It measures every text of every rule in two languages, and the demo account has four rules: more time than usual
  test.slow();
  await page.setViewportSize({ width: 360, height: 780 });
  await openDemo(page);
  await page.goto('/recurring');
  for (const language of ['vi', 'de']) {
    await useLanguage(page, language);
    const rows = page.getByTestId('rule-row');
    await expect(rows.first()).toBeVisible();
    for (const row of await rows.all()) {
      const sw = await box(row.getByRole('switch'));
      for (const part of await row.locator('span, small, button').filter({ visible: true }).all()) {
        if (await part.evaluate((el) => el.getAttribute('role') === 'switch' || el.closest('[role="switch"]'))) continue;
        const text = await part.evaluate((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()));
        if (text || (await part.evaluate((el) => el.tagName === 'BUTTON'))) {
          expect(overlap(sw, await box(part)), `${language}: "${await part.innerText()}" is under the switch`).toBe(false);
        }
      }
    }
  }
});

test.describe('chart tooltips', () => {
  // Hover with a mouse, tap with a finger
  async function point(page, testInfo, locator, fx, fy) {
    const b = await box(locator);
    const x = b.left + b.width * fx;
    const y = b.top + b.height * fy;
    if (isPhone(testInfo)) await page.touchscreen.tap(x, y);
    else await page.mouse.move(x, y, { steps: 4 });
  }

  test('the card of the daily line stays inside its part of the page and covers no title, and a tap elsewhere hides it', { tag: '@smoke' }, async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDemo(page);
    await page.goto('/reports');
    const chart = page.getByRole('slider').first();
    await chart.scrollIntoViewIfNeeded();
    await waitUntilStill(page);
    // the chart 260 px below the top of the window: room above it for the card, under the menu
    await page.evaluate((top) => window.scrollBy(0, top - 260), (await box(chart)).top);
    const section = await box(chart.locator('xpath=ancestor::section[1]'));
    const before = new Set();

    for (const share of [0.02, 0.4, 0.75]) {
      await point(page, testInfo, chart, share, 0.6);
      const card = chart.locator('xpath=ancestor::section[1]').locator('[data-chart-card]');
      // The card of this point: the card of the point before is still there until the tap is handled
      await expect.poll(async () => !before.has(await card.locator('p').first().textContent())).toBe(true);
      before.add(await card.locator('p').first().textContent());
      const place = await box(card);
      expect(place.left).toBeGreaterThanOrEqual(section.left - 1);
      expect(place.right).toBeLessThanOrEqual(section.right + 1);
      expect(overlap(place, await box(page.getByTestId('menu'))), 'the card is under the menu').toBe(false);
      // it does not glide from its last place
      expect(await card.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
    }

    if (isPhone(testInfo)) {
      await page.touchscreen.tap(section.left + 4, (await box(chart)).bottom + 30);
      await expect(page.locator('[data-chart-card]')).toHaveCount(0);
    }
  });

  test('the columns of the months are read over the chart, and never leave their part of the page', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDemo(page);
    await page.getByRole('button', { name: 'By month' }).click();
    const part = page.getByRole('region', { name: 'The last six months' });
    const columns = part.locator('button[data-key]');
    await expect(columns).toHaveCount(6);
    await columns.first().scrollIntoViewIfNeeded();
    const section = await box(part);
    for (const index of [0, 3, 5]) {
      const column = columns.nth(index);
      const month = await column.getAttribute('data-key');
      await point(page, testInfo, column, 0.5, 0.6);
      if (!isPhone(testInfo)) await page.mouse.click(...Object.values(await middle(column)));
      await expect(column).toHaveAttribute('aria-pressed', 'true');
      await expect(part.getByTestId('spending-total')).toHaveText(/₫$/);
      const place = await box(column);
      expect(place.left, month).toBeGreaterThanOrEqual(section.left - 1);
      expect(place.right, month).toBeLessThanOrEqual(section.right + 1);
      expect(overlap(await box(part.getByTestId('spending-total')), place), month).toBe(false);
    }
  });
});

test('no page scrolls sideways on a phone, in French, German and Vietnamese', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), 'Phones only');
  test.setTimeout(120000);
  await page.setViewportSize({ width: 360, height: 780 });
  await openDemo(page);
  const paths = ['/', '/transactions', '/reports?tab=monthly', '/reports?tab=yearly', '/reports?tab=calendar', '/budgets', '/recurring', '/savings', '/debts', '/wallets', '/categories', '/notifications', '/settings/profile'];
  for (const language of ['fr', 'de', 'vi']) {
    await useLanguage(page, language);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const sideways = await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
      expect(sideways, `${language} ${path} scrolls sideways`).toBeLessThanOrEqual(1);
    }
  }
});

test('the hero of a page keeps its size when the count arrives (Spanish, 1440 px)', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The wide layout');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    window.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await openDemo(page);
  await useLanguage(page, 'es');
  await page.route('**/api/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fallback();
  });
  for (const path of ['/transactions', '/budgets', '/wallets']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await waitUntilStill(page);
    expect(await page.evaluate(() => window.__shift), `${path} jumped`).toBeLessThan(0.02);
  }
});

test('cards that change on hover stay still when the mouse rests on their bottom edge', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'Hover needs a mouse');
  await openDemo(page);
  for (const { path, selector } of [
    { path: '/savings', selector: '[data-testid="goal-card"]' },
    { path: '/wallets', selector: '[data-testid="wallet-card"]' },
    { path: '/budgets', selector: '[data-testid="budget-row"]' },
  ]) {
    await page.goto(path);
    const card = page.locator(selector).first();
    await expect(card).toBeVisible();
    await page.waitForLoadState('networkidle');
    const b = await box(card);
    await page.mouse.move(b.left + b.width / 2, b.bottom - 1, { steps: 3 });
    // What the eye sees: the card rises once and stays up. A bounce goes up and down again and again, so its top
    // changes direction; count those turns over 1.5 s (moves under 0.1 px are rounding)
    const turns = await card.evaluate(
      (el) =>
        new Promise((resolve) => {
          let last = el.getBoundingClientRect().top;
          let direction = 0;
          let count = 0;
          const end = performance.now() + 1500;
          const tick = () => {
            const top = el.getBoundingClientRect().top;
            const step = top - last;
            if (Math.abs(step) > 0.1) {
              const now = Math.sign(step);
              if (direction && now !== direction) count += 1;
              direction = now;
              last = top;
            }
            if (performance.now() < end) requestAnimationFrame(tick);
            else resolve(count);
          };
          requestAnimationFrame(tick);
        })
    );
    expect(turns, `${path}: the card bounced`).toBe(0);
  }
});

// On a phone the + stands in the bar at the bottom, on a computer in the bar at the top. What is under a bar at the bottom can only
// be reached at the end of the page, what is under one at the top only at its start.
test('where a page cannot be scrolled further, the + covers nothing', async ({ page }, testInfo) => {
  await openDemo(page);
  const sizes = isPhone(testInfo) ? [null] : [null, { width: 844, height: 390 }];
  for (const size of sizes) {
    if (size) await page.setViewportSize(size);
    for (const path of ['/notifications', '/transactions', '/']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const plus = page.getByRole('button', { name: 'New entry', exact: true }).filter({ visible: true });
      const isAtTheTop = (await box(plus)).bottom < (await page.evaluate(() => innerHeight / 2));
      await page.evaluate((atTheTop) => window.scrollTo(0, atTheTop ? 0 : document.scrollingElement.scrollHeight), isAtTheTop);
      const fab = await box(plus);
      const covered = await page.evaluate((f) => {
        const hits = [];
        for (const el of document.querySelectorAll('main button, main a, main input, main td, main strong, main span, main p, footer p')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || r.bottom > innerHeight || r.top < 0) continue;
          if (Math.min(r.right, f.right) - Math.max(r.left, f.left) > 1 && Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top) > 1) hits.push(el.textContent.trim().slice(0, 30));
        }
        return hits;
      }, fab);
      expect(covered, `${path}${size ? ` at ${size.width}x${size.height}` : ''}`).toEqual([]);
    }
  }
});

// The device keeps nothing of the account here. With the last numbers on the device the app opens at once (speed.spec.js).
test.describe('the server waking up', () => {
  test('a stored session waits for the server, says so, and opens the page by itself when it answers', { tag: '@smoke' }, async ({ page }) => {
    await openDemo(page);
    await forgetKept(page);
    let down = true;
    await page.route('**/api/auth/me', (route) =>
      down ? route.fulfill({ status: 503, contentType: 'application/json', body: '{"success":false,"message":"Service unavailable"}' }) : route.fallback()
    );
    await page.goto('/transactions');
    await expect(page.getByRole('heading', { name: 'Waiting for the server', level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/transactions$/);
    down = false;
    await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible({ timeout: 15000 });
  });

  test('a slow answer says that the server is starting', async ({ page }) => {
    await openDemo(page);
    await forgetKept(page);
    await page.route('**/api/auth/me', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 8000));
      await route.fallback();
    });
    await page.goto('/');
    await expect(page.getByRole('status').filter({ hasText: 'The server was asleep and is waking up' })).toBeVisible({ timeout: 7500 });
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible({ timeout: 15000 });
  });
});

test('a page whose code cannot be downloaded offline opens by itself when the network is back', async ({ page, context }) => {
  await openDemo(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  // Savings was never opened: its code is not in the browser yet
  await page.getByRole('link', { name: 'Savings', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'This page did not open', level: 1 })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'Savings', level: 1 })).toBeVisible({ timeout: 15000 });
});

test('on a tablet the list of accounts of the admin fits the page', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The tablet width of the desktop layout');
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@e2e.test');
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth)).toBeLessThanOrEqual(1);
});

test('on a page nobody touches the light over the logo stops after 8 s and goes on with the next input, while the coin keeps turning', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  // The real motion of the page (the tests run with reduced motion elsewhere, which stops the decorations anyway)
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // The landing page: inside the app nothing moves without end
  await page.goto('/welcome');
  const turn = page.locator('header [data-testid="logo-coin"] > span > span');
  await expect(turn).toBeAttached();
  const light = page.locator('header [data-testid="logo-coin"] [class*="sheen"]').first();
  const state = () => light.evaluate((el) => getComputedStyle(el).animationPlayState);
  const turns = () => turn.evaluate((el) => getComputedStyle(el).animationPlayState);
  const idle = () => page.evaluate(() => document.documentElement.hasAttribute('data-idle'));

  // Moving while the page is used
  if (isPhone(testInfo)) await page.touchscreen.tap(5, 300);
  else await page.mouse.move(400, 300);
  expect(await idle()).toBe(false);
  expect(await state()).toBe('running');

  // No input for 8 s
  await expect.poll(idle, { timeout: 12000, intervals: [1000] }).toBe(true);
  expect(await state()).toBe('paused');
  expect(await turns()).toBe('running');

  // The next input: it goes on
  if (isPhone(testInfo)) await page.touchscreen.tap(5, 320);
  else await page.mouse.move(420, 320);
  await expect.poll(idle).toBe(false);
  expect(await state()).toBe('running');
});

// ---------- Large and long data (a new account filled through the API) ----------

const sidewaysScroll = (page) => page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);

test('a very large amount stays inside its place on the Dashboard, on a phone and on a wide screen', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(isPhone(testInfo) ? { width: 360, height: 780 } : { width: 1440, height: 900 });
  await register(page, testInfo, 'big-amount');
  const categories = await apiCall(page, 'GET', '/categories');
  const food = categories.find((c) => c.name === 'Food');
  const salary = categories.find((c) => c.name === 'Salary');
  await apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount: 999999999999, note: 'huge' });
  await apiCall(page, 'POST', '/transactions', { categoryId: salary._id, amount: 9871116000, note: 'income' });
  await page.reload();
  const balance = page.getByTestId('stat-balance');
  await expect(balance).toContainText('−990,128,883,999');
  await expect(page.getByTestId('stat-expense')).toContainText('999,999,999,999');

  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(1);
  // The box of the digits themselves (they can run out of the box of their element)
  const digits = (locator) => locator.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  });
  // The four numbers of the month are links, the parts of the balance stand on the glass
  const paneOf = (id) => page.getByTestId(id).locator('xpath=ancestor::*[self::a or @data-balance][1]');
  for (const id of ['stat-balance', 'stat-income', 'stat-expense']) {
    const value = await digits(page.getByTestId(id));
    const pane = await box(paneOf(id));
    expect(value.right, `${id} leaves its pane`).toBeLessThanOrEqual(pane.right + 1);
    expect(value.left).toBeGreaterThanOrEqual(pane.left - 1);
  }
  const income = await digits(page.getByTestId('stat-income'));
  const expense = await digits(page.getByTestId('stat-expense'));
  expect(overlap(income, expense), 'the income runs over the expense').toBe(false);
  expect(overlap(await digits(balance), income), 'the balance runs over the income').toBe(false);
  expect(overlap(await digits(balance), expense), 'the balance runs over the expense').toBe(false);
  const available = await digits(page.getByTestId('stat-available'));
  expect(available.right, 'the money in the wallets leaves the window').toBeLessThanOrEqual(page.viewportSize().width);
  expect(overlap(available, await box(paneOf('stat-income'))), 'the money in the wallets runs over the income').toBe(false);
  expect(overlap(available, await box(paneOf('stat-balance'))), 'the money in the wallets runs over the glass').toBe(false);
});

test('one long word in a category name breaks inside its budget instead of running under the button', async ({ page }, testInfo) => {
  if (isPhone(testInfo)) await page.setViewportSize({ width: 360, height: 780 });
  await register(page, testInfo, 'long-word');
  const name = 'Gesundheitsvorsorgeleistungen';
  const category = await apiCall(page, 'POST', '/categories', { name, type: 'expense', color: '#0EA5E9' });
  const month = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
  await apiCall(page, 'POST', '/budgets', { categoryId: category._id, month, amount: 1000000 });
  await page.goto('/budgets');
  const card = page.getByTestId('budget-row').filter({ hasText: name });
  await expect(card).toBeVisible();
  const title = await box(card.getByText(name, { exact: true }));
  // The row itself is a button too, with the name inside
  const besideTheName = card.getByRole('button').filter({ visible: true, hasNotText: name });
  await expect(card.getByText('0%')).toBeVisible();
  expect(overlap(title, await box(card.getByText('0%'))), 'the name runs under the percent').toBe(false);
  for (const button of await besideTheName.all()) {
    expect(overlap(title, await box(button)), `the name runs under "${await button.getAttribute('aria-label')}"`).toBe(false);
  }
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(1);
});

test('the groups of the pictures never make the page scroll sideways (Vietnamese, French, Spanish)', async ({ page }, testInfo) => {
  // The demo account keeps its picture: a new account
  await page.setViewportSize(isPhone(testInfo) ? { width: 360, height: 780 } : { width: 1024, height: 768 });
  await register(page, testInfo, 'avatar-tabs');
  for (const language of ['vi', 'fr', 'es']) {
    await useLanguage(page, language);
    await page.goto('/settings/profile');
    await page.locator('#settings-account button').first().click();
    const tabs = page.getByRole('dialog').getByRole('group').first();
    await expect(tabs).toBeVisible();
    expect(await sidewaysScroll(page), `${language}: the page scrolls sideways`).toBeLessThanOrEqual(1);
    // Every group can still be reached: the last one is scrolled into view inside its row
    const last = tabs.getByRole('button').last();
    await last.scrollIntoViewIfNeeded();
    const card = await box(tabs.locator('xpath=..'));
    const tab = await box(last);
    expect(tab.right, `${language}: the last group stays out of reach`).toBeLessThanOrEqual(card.right + 1);
  }
});

test('Categories: with many categories nothing jumps when the list arrives (1060 px)', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'The one-column layout of a narrow desktop window');
  await page.setViewportSize({ width: 1060, height: 800 });
  await register(page, testInfo, 'many-categories');
  for (let i = 1; i <= 24; i += 1) {
    await apiCall(page, 'POST', '/categories', { name: `Category number ${i}`, type: 'expense', color: '#0EA5E9' });
  }
  await page.addInitScript(() => {
    window.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  // A slow answer, as on the free server: the loading state stays on screen for a while
  await page.route('**/api/categories**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fallback();
  });
  await forgetKept(page);
  await page.goto('/categories');
  await expect(page.getByText('Category number 24')).toBeVisible();
  await waitUntilStill(page);
  expect(await page.evaluate(() => window.__shift)).toBeLessThan(0.05);
});

test('the canonical link names the open public page, not the root of the site', async ({ page }) => {
  for (const path of ['/welcome', '/about', '/privacy', '/login']) {
    await page.goto(path);
    await expect(page.locator('main h1, h1').first()).toBeVisible();
    await expect.poll(() => page.locator('link[rel="canonical"]').evaluate((link) => new URL(link.href).pathname)).toBe(path);
  }
});

// Firefox reports the downloads that a navigation breaks off as failed. The app took that for a missing file and loaded
// the page that was being left again, which cancelled the navigation.
test('going to another address while the code of a page is still on its way opens that address', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.route('**/assets/WelcomePage-*.js', () => {}); // the code of the landing page never arrives
  await page.locator('a[href="/welcome"]').first().click();
  await expect(page).toHaveURL(/\/welcome$/);

  await page.goto('/about');
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator('h1').first()).toBeVisible();
});
