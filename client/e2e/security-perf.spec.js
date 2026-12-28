import { test, expect } from '@playwright/test';
import { keepTheCode, openDemo } from './helpers/account.js';
import { API_URL } from './helpers/servers.js';

// Pages are loaded when they are opened, and the API sends security headers.

// The build puts the code of the charts in a file whose name it chooses itself, so a script is recognised by its text: the
// number over the columns has the name "spending-total" (components/Chart/SpendingBars.tsx).
function watchChartCode(page) {
  const found = [];
  const reads = [];
  page.on('response', (response) => {
    if (response.request().resourceType() !== 'script') return;
    reads.push(
      response
        .text()
        .then((text) => text.includes('spending-total') && found.push(response.url()))
        .catch(() => {})
    );
  });
  // The URLs of the downloaded scripts that hold the charts, once every answer so far has been read
  return async () => {
    await Promise.all(reads);
    return found;
  };
}

test('the Login page does not wait for the code of the charts, the Dashboard needs it', async ({ page }) => {
  const chartScripts = watchChartCode(page);
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector('h1')) return;
      window.titleShownAt = performance.now();
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  // The code of the Dashboard is fetched in advance (getAppReady), but only once the Login page stands and has nothing to do
  const askedTooEarly = await page.evaluate(
    (urls) => urls.filter((url) => performance.getEntriesByName(url).some(({ startTime }) => startTime < window.titleShownAt)),
    await chartScripts()
  );
  expect(await page.evaluate(() => window.titleShownAt)).toBeGreaterThan(0);
  expect(askedTooEarly).toEqual([]);

  // The Dashboard of an account with transactions opens, and only now the code of its charts is downloaded
  await openDemo(page);
  await expect(page.getByTestId('spending-total')).toBeVisible();
  expect((await chartScripts()).length).toBeGreaterThan(0);
});

test('pages opened by their address are downloaded on demand and show their content', async ({ page }, testInfo) => {
  const email = `perf-nav-${testInfo.project.name}-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill('Perf Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await keepTheCode(page);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  // Straight to another page by its address: its code is downloaded, then it shows
  await page.goto('/categories');
  await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible();
  await page.goto('/this-page-does-not-exist');
  await expect(page.getByRole('heading', { name: 'Lost', level: 1 })).toBeVisible();
});

test('the API answers with security headers and without X-Powered-By', async ({ request }) => {
  const response = await request.get(`${API_URL}/health`);

  expect(response.status()).toBe(200);
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
  expect(response.headers()['strict-transport-security']).toBeTruthy();
  expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(response.headers()['x-powered-by']).toBeUndefined();
});

test('the API refuses a login body with an operator (400) and a body over 100 kB (413)', async ({ request }) => {
  const injection = await request.post(`${API_URL}/auth/login`, { data: { email: { $ne: null }, password: { $ne: null } } });
  expect(injection.status()).toBe(400);
  expect((await injection.json()).success).toBe(false);

  const tooBig = await request.post(`${API_URL}/auth/login`, { data: { email: 'someone@example.com', password: 'x'.repeat(150 * 1024) } });
  expect(tooBig.status()).toBe(413);
  expect((await tooBig.json()).code).toBe('PAYLOAD_TOO_LARGE');
});
