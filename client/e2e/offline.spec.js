import { expect, test } from '@playwright/test';
import { openDemo } from './helpers/account.js';
import { keptAnswers } from './helpers/kept.js';

// Offline use. The tests run on the build (vite preview), where the service worker exists; the other test files
// block it (playwright.config.js), these ones let it run.

test.use({ serviceWorkers: 'allow' });

// Signs in to the demo account, then loads the page once more through the service worker, which has the files of the app. The
// app itself keeps the answers of the API.
async function loadThroughServiceWorker(page, path = '/') {
  await openDemo(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await expect.poll(() => keptAnswers(page)).toEqual(expect.arrayContaining(['me', 'wallets']));
}

test('offline, the dashboard that was loaded is still there, with the banner and locked buttons', { tag: '@smoke' }, async ({ page, context }) => {
  // No count-up animation, so the number can be read right away
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await loadThroughServiceWorker(page);
  const income = page.locator('article', { hasText: 'Income' }).first();
  await expect(income).toContainText(/[1-9]/);
  const shown = await income.textContent();

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText("You're offline – showing saved data")).toBeVisible();
  await expect(income).toHaveText(shown);
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'reconnecting');

  // The round "+" is locked and says why
  const quickAdd = page.getByRole('button', { name: 'Quick add', exact: true });
  await expect(quickAdd).toBeDisabled();
  await expect(quickAdd).toHaveAttribute('title', "Not available while you're offline");

  // Back online: the banner goes and the button works again
  await context.setOffline(false);
  await expect(page.getByText("You're offline – showing saved data")).toBeHidden();
  await expect(quickAdd).toBeEnabled();
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'live', { timeout: 15000 });
});

test('the banner comes up on an open page, and add, edit and delete are locked on the Transactions page', async ({ page, context }) => {
  await loadThroughServiceWorker(page, '/transactions');
  await expect(page.getByText("You're offline – showing saved data")).toBeHidden();

  await context.setOffline(true);
  await expect(page.getByText("You're offline – showing saved data")).toBeVisible();
  await expect(page.getByTestId('live-status')).toHaveAttribute('data-status', 'reconnecting');
  await expect(page.getByRole('button', { name: 'Add transaction' }).first()).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Import' })).toBeDisabled();

  await context.setOffline(false);
  await expect(page.getByRole('button', { name: 'Add transaction' }).first()).toBeEnabled();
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

  const menu = page.getByRole('button', { name: 'Open menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByTestId('account').click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/(login|welcome)$/);
  await expect.poll(() => keptAnswers(page)).toEqual([]);
});

test('the manifest has a maskable icon and the "Add transaction" shortcut, which opens Quick add', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  expect(manifest.shortcuts).toEqual([expect.objectContaining({ name: 'Add transaction', url: '/?quickAdd=1' })]);

  await openDemo(page);

  await page.goto(manifest.shortcuts[0].url);
  await expect(page.getByRole('dialog', { name: 'Quick add' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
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
