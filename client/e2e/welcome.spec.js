import { expect, test } from '@playwright/test';
import { apiCall, keepTheCode, openDemo } from './helpers/account.js';
import { openMore } from './helpers/device.js';
import { amountIn, entrySheet, save } from './helpers/entry.js';
import { API_URL } from './helpers/servers.js';

// The public landing page, the one-click demo account and the first steps of a new one.
// The API (playwright.config.js, in-memory database) seeds the demo account when it starts (server/src/e2e.ts).

test('a visitor who opens the site sees the landing page', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { name: 'Where did all the money go?', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ledgerling' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'See one day' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();
  await expect(page).toHaveTitle(/Ledgerling/);
});

test('the scenes follow each other: a day, a chart, a line to try and what is special', async ({ page }) => {
  await page.goto('/welcome');

  // The evening adds up the four amounts of the day
  const day = page.getByRole('region', { name: 'A day in the life of your money' });
  await day.getByRole('tab', { name: /23:00/ }).click();
  await expect(day.getByRole('tabpanel')).toContainText('185,000');

  // The chart is there once the scene has been scrolled, and the arrow keys read it
  const chart = page.getByRole('slider', { name: /Spending added up through December/ });
  await chart.focus();
  await page.keyboard.press('End');
  await expect(chart).toHaveAttribute('aria-valuetext', /5,420,000/);

  const line = page.getByRole('textbox', { name: 'Your line' });
  await line.fill('lunch 45k yesterday');
  await expect(page.getByRole('region', { name: 'Write it like a message' })).toContainText('45,000');

  const ours = page.getByRole('region', { name: 'Made for the way we really spend' });
  await expect(ours.getByRole('listitem')).toHaveCount(5);
  await expect(page.getByRole('link', { name: /View on GitHub/ })).toHaveAttribute('href', /github\.com\/minhtriqn05\/ledgerling/);
});

test('every picture is there, from the top of the page to its end', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const picture of await page.locator('img').all()) {
    // Pictures further down only come when somebody gets near them; the ones of another hour or another screen are not shown
    if (!(await picture.isVisible())) continue;
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((image) => image.complete && image.naturalWidth), await picture.getAttribute('src')).toBeGreaterThan(0);
  }
});

test('trying a line sends nothing to the server', async ({ page }) => {
  await page.goto('/welcome');
  const line = page.getByRole('textbox', { name: 'Your line' });
  await line.scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  const sent = [];
  page.on('request', (request) => request.url().startsWith(API_URL) && sent.push(request.url()));
  await line.press('End');
  await line.pressSequentially(' tea 20k');
  await expect(line).toHaveValue(/tea 20k$/);
  expect(sent).toEqual([]);
});

test('without motion every scene stands over its picture, and nothing is as high as three windows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);

  const { innerHeight, highest } = await page.evaluate(() => ({
    innerHeight: window.innerHeight,
    highest: Math.max(...['night', 'mist', 'closing'].map((name) => document.querySelector(`[data-scene="${name}"]`).clientHeight)),
  }));
  expect(highest).toBeLessThan(innerHeight * 1.6);
});

test('the page never scrolls sideways', async ({ page }) => {
  await page.goto('/welcome');
  for (const part of ['#one-day', '#chart', '#try']) {
    await page.locator(part).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('the page that is drawn already stays the same one when its code comes late', async ({ page }) => {
  await page.route('**/assets/WelcomePage-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/welcome', { waitUntil: 'commit' });
  const drawn = await page.locator('#one-day').elementHandle();
  // React has taken it over
  await expect(page.locator('#root')).not.toHaveAttribute('data-waiting');
  expect(await drawn.evaluate((element) => element.isConnected)).toBe(true);
});

test('Create a free account and Log in lead to the register and login pages', async ({ page }) => {
  await page.goto('/welcome');
  await page.getByRole('link', { name: 'Create a free account' }).click();
  await expect(page).toHaveURL(/\/register$/);

  await page.goto('/welcome');
  await page.getByRole('link', { name: 'Log in' }).last().click();
  await expect(page).toHaveURL(/\/login$/);
});

test('the page follows the language that is chosen', async ({ page }) => {
  await page.goto('/welcome');
  await page.getByTestId('language-select').click();
  await page.getByRole('option', { name: 'Tiếng Việt' }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.getByRole('button', { name: 'Dùng thử bản demo' })).toBeVisible();
});

test('Try the demo says the server is starting, then opens the Dashboard with data', { tag: '@smoke' }, async ({ page }) => {
  // The free Render server needs up to a minute to wake up: a slow answer shows the waiting text
  await page.route('**/api/auth/demo', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Try the demo' }).click();

  await expect(page.getByRole('status').filter({ hasText: 'Starting the server, this can take up to a minute' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeDisabled();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  // Real numbers, not an empty account
  await expect(page.getByTestId('stat-income')).not.toHaveText(/^0\s/);
  await expect(page.getByTestId('stat-expense')).not.toHaveText(/^0\s/);
  await expect(page.getByTestId('get-started')).toHaveCount(0);
  // The Food budget is over its limit, the Entertainment one is close
  const budgets = page.getByRole('region', { name: 'Budgets', exact: true });
  await expect(budgets.locator('[data-status="over"]')).toHaveCount(1);
  await expect(budgets.locator('[data-status="warning"]').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saving for', exact: true })).toBeVisible();
  await openMore(page);
  await expect(page.getByTestId('account-name')).toHaveText('Demo User');
});

test('a press on a button counts, also before the code of the page has arrived', { tag: '@smoke' }, async ({ page }) => {
  let arrived;
  let letGo;
  const hold = () => (arrived = new Promise((resolve) => (letGo = resolve)));
  hold();
  await page.route(/\/assets\/.*\.js$/, async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto('/welcome', { waitUntil: 'commit' });
  // The list of languages opens as soon as it can; then the demo, on a page that waits again
  await page.getByTestId('language-select').click();
  letGo();
  await expect(page.getByRole('option', { name: 'Tiếng Việt' })).toBeVisible();

  hold();
  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Try the demo' }).click();
  letGo();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});

test('Try the demo explains it when the demo account is not on the server (503), and works again later', async ({ page }) => {
  // What a server whose database was never seeded answers (see `npm run seed`)
  let seeded = false;
  await page.route('**/api/auth/demo', async (route) => {
    if (seeded) return route.continue();
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, message: 'Demo account is not available', code: 'DEMO_UNAVAILABLE' }),
    });
  });
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Try the demo' }).click();

  // A message in plain words instead of silence; the button works again; nobody is signed in
  await expect(page.getByRole('alert')).toContainText('The demo is not available right now. Please try again later.');
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeEnabled();
  await expect(page).toHaveURL(/\/welcome$/);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

  // Once the account exists, the same button signs in
  seeded = true;
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});

test('the footer says whose project this is', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('contentinfo')).toContainText('An individual final project by Nguyễn Minh Trí');
});

test('the demo account has 4 months of transactions up to today and four recurring rules', async ({ page }) => {
  await openDemo(page);
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: `Bearer ${token}` };

  const all = await (await page.request.get(`${API_URL}/transactions?from=2000-01-01&limit=100`, { headers })).json();
  expect(all.meta.total).toBeGreaterThanOrEqual(78);
  const rules = await (await page.request.get(`${API_URL}/recurring`, { headers })).json();
  expect(rules.data.map((rule) => rule.category.name).sort()).toEqual(['Dạy thêm', 'Hưởng thụ', 'Lương', 'Nhà cửa']);
});

test('a signed-in user who opens /welcome stays there and sees Open app instead of Log in and a new account', async ({ page }) => {
  await openDemo(page);

  await page.goto('/welcome');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { name: 'Where did all the money go?', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Log in' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Create a free account' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Open app' }).last().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});

test('Settings offers the demo account no password, sessions and end of the account, also when the address is typed', async ({ page }) => {
  await openDemo(page);
  for (const path of ['/settings', '/settings/security', '/settings/danger']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeAttached();
    await expect(page.getByText('You are using the shared demo account')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Appearance' })).toBeVisible();
    for (const hidden of ['Change password', 'Log out of all other devices', 'Delete']) {
      await expect(page.getByRole('button', { name: hidden, exact: true })).toHaveCount(0);
    }
  }
});

test('the API refuses the demo account to change the password, log out everywhere or delete itself', async ({ page }) => {
  await openDemo(page);
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: `Bearer ${token}` };

  const password = await page.request.patch(`${API_URL}/users/me/password`, {
    headers,
    data: { currentPassword: 'demo-e2e-secret', newPassword: 'visitor-new-pass' },
  });
  const logoutAll = await page.request.post(`${API_URL}/auth/logout-all`, { headers });
  const remove = await page.request.delete(`${API_URL}/users/me`, { headers, data: { password: 'demo-e2e-secret' } });

  for (const response of [password, logoutAll, remove]) {
    expect(response.status()).toBe(403);
    expect((await response.json()).code).toBe('DEMO_READ_ONLY');
  }
  // The demo can still be used
  expect((await page.request.get(`${API_URL}/auth/me`, { headers })).status()).toBe(200);
});

test('an empty Dashboard shows the first steps, and ticks a step once it is done', async ({ page }, testInfo) => {
  const email = `e2e-onboarding-${testInfo.project.name}-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill('New Person');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await keepTheCode(page);

  const steps = page.getByTestId('get-started');
  await expect(steps).toBeVisible();
  const step = (name) => steps.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
  const done = steps.locator('li[data-done="true"]');
  await expect(steps.getByRole('listitem')).toHaveCount(3);
  await expect(done).toHaveCount(0);

  // What is in the wallet, in the form of the wallet
  await step('How much do you have now?').getByRole('button', { name: 'Enter the balance' }).click();
  const wallet = page.getByRole('dialog');
  await wallet.getByRole('textbox', { name: /balance|How much/i }).fill('3000000');
  await wallet.locator('button[type="submit"]').click();
  await expect(wallet).toBeHidden();
  await expect(done).toHaveCount(1);
  await expect(done).toContainText('How much do you have now?');

  // The first entry
  await step('Write the first entry').getByRole('button', { name: 'Write it now' }).click();
  await amountIn(entrySheet(page)).fill('35000');
  await save(entrySheet(page));
  await expect(done).toHaveCount(2);
  await expect(page.getByTestId('stat-available')).toContainText('2,965,000');

  // The step opens the form of its page, and with the last one done the steps are gone
  await step(/^Set a limit for/).getByRole('button', { name: 'Set a limit' }).click();
  const limit = page.getByRole('dialog');
  await limit.getByRole('textbox').first().fill('2000000');
  await limit.locator('button[type="submit"]').click();
  await expect(limit).toBeHidden();
  await expect(steps).toHaveCount(0);
  // On screen it is done at once, in the database a moment later
  const month = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
  await expect.poll(async () => (await apiCall(page, 'GET', `/budgets?month=${month}`)).length).toBe(1);
});
