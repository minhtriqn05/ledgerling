import { expect, test } from '@playwright/test';
import { apiCall, openDemo, register } from './helpers/account.js';
import { isPhone, logOut } from './helpers/device.js';
import { addQuickly, amountIn, entrySheet, lineIn, openEntry, rowsWith } from './helpers/entry.js';
import { keptAnswers } from './helpers/kept.js';

// Offline use. The tests run on the build (vite preview), where the service worker exists; the other test files
// block it (playwright.config.js), these ones let it run.

test.use({ serviceWorkers: 'allow' });

const NO_NETWORK = 'No connection, writing still works.';

// Signs in (to the demo account, if nothing else is asked for), then loads the page once more through the service worker, which has the files of the app. The
// app itself keeps the answers of the API.
async function loadThroughServiceWorker(page, path = '/', signIn = openDemo) {
  await signIn(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await expect.poll(() => keptAnswers(page)).toEqual(expect.arrayContaining(['me', 'wallets']));
}

test('offline, the dashboard that was loaded is still there, it says so, and an entry can be written', { tag: '@smoke' }, async ({ page, context }) => {
  // No count-up animation, so the number can be read right away
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await loadThroughServiceWorker(page);
  const income = page.getByTestId('stat-income');
  await expect(income).toContainText(/[1-9]/);
  const shown = await income.textContent();

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText(NO_NETWORK)).toBeVisible();
  await expect(income).toHaveText(shown);
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'reconnecting');

  await openEntry(page);
  await page.keyboard.press('Escape');

  // Back online: the pill goes
  await context.setOffline(false);
  await expect(page.getByText(NO_NETWORK)).toBeHidden();
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'live', { timeout: 15000 });
});

test('the pill comes up on an open page; entries can still be written, and what needs the server is locked', async ({ page, context }, testInfo) => {
  await loadThroughServiceWorker(page, '/transactions');
  await expect(page.getByText(NO_NETWORK)).toBeHidden();

  await context.setOffline(true);
  await expect(page.getByText(NO_NETWORK)).toBeVisible();
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'reconnecting');
  await expect(page.getByRole('button', { name: 'New entry', exact: true }).filter({ visible: true })).toBeEnabled();
  if (isPhone(testInfo)) await page.goto('/settings');
  const importButton = page.getByRole('button', { name: 'Import CSV' });
  await expect(importButton).toBeDisabled();
  await expect(importButton).toHaveAttribute('title', "Not available while you're offline");

  await context.setOffline(false);
  await expect(importButton).toBeEnabled();
});

test('three transactions written without a network survive a reload and are saved once each', { tag: '@smoke' }, async ({ page, context }, testInfo) => {
  test.setTimeout(60000);
  await loadThroughServiceWorker(page, '/transactions', () => register(page, testInfo, 'offline'));
  await context.setOffline(true);
  for (const line of ['Lunch one 40k', 'Lunch two 41k', 'Lunch three 42k']) await addQuickly(page, line);
  await expect(rowsWith(page, 'Waiting to sync')).toHaveCount(3);
  await expect(page.getByText('No connection. 3 entries are waiting to be sent.')).toBeVisible();

  await page.reload();
  await expect(rowsWith(page, 'Waiting to sync')).toHaveCount(3);

  await context.setOffline(false);
  await expect(rowsWith(page, 'Waiting to sync')).toHaveCount(0, { timeout: 40000 });
  await expect(rowsWith(page, 'Lunch')).toHaveCount(3);
  await page.reload();
  await expect(rowsWith(page, 'Lunch')).toHaveCount(3);
  const saved = await apiCall(page, 'GET', '/transactions');
  expect(saved.map(({ amount }) => amount).sort()).toEqual([40000, 41000, 42000]);
});

test('logging out deletes the saved answers, and nothing of the API is anywhere else', async ({ page }) => {
  await loadThroughServiceWorker(page);
  await expect.poll(() => keptAnswers(page)).toEqual(expect.arrayContaining(['budgets', 'debts', 'goals', 'summary']));
  const inTheServiceWorker = await page.evaluate(async () => {
    const caches = await Promise.all((await window.caches.keys()).map((name) => window.caches.open(name)));
    const requests = (await Promise.all(caches.map((cache) => cache.keys()))).flat();
    return requests.map(({ url }) => new URL(url).pathname).filter((path) => path.startsWith('/api'));
  });
  expect(inTheServiceWorker).toEqual([]);

  await logOut(page);
  await expect(page).toHaveURL(/\/(login|welcome)$/);
  await expect.poll(() => keptAnswers(page)).toEqual([]);
});

test('the manifest has a maskable icon, and a shortcut and a shared text that open the entry sheet', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  expect(manifest.shortcuts).toEqual([expect.objectContaining({ name: 'New entry', url: '/?quickAdd=1' })]);
  expect(manifest.share_target).toEqual({ action: '/transactions', method: 'GET', params: { text: 'shared' } });

  await openDemo(page);

  await page.goto(manifest.shortcuts[0].url);
  await expect(entrySheet(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  // Another app shares the text of a message
  await page.goto(`/transactions?shared=${encodeURIComponent('Coffee 35k')}`);
  await expect(lineIn(entrySheet(page))).toHaveValue('Coffee 35k');
  await expect(amountIn(entrySheet(page))).toHaveValue('35,000');
  await expect(page).toHaveURL(/\/transactions$/);
});

test('Settings offers the install: the button with the browser event, the instructions without it', async ({ page }) => {
  await openDemo(page);
  await page.goto('/settings/app');
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();

  // Chrome decides by itself when to send the event, so the test sends one
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => {
      window.installPromptShown = true;
    };
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Install app' }).click();
  await expect.poll(() => page.evaluate(() => window.installPromptShown)).toBe(true);

  // The offer works once; then come the instructions
  await expect(page.getByText('Add to Home Screen', { exact: false }).first()).toBeVisible();
});
