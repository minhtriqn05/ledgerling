import { expect, test } from '@playwright/test';
import { PASSWORD, apiCall, register } from './helpers/account.js';
import { isPhone, openMenuIfNeeded } from './helpers/device.js';
import { addQuickly, rowsWith } from './helpers/quickly.js';

// What is written while the server does not answer: it is on screen at once, it is safe on the device, and it is saved exactly once.
// offline.spec.js has the same without a network at all.

const API = /\/api\//;
const LUNCHES = ['Lunch one 40k', 'Lunch two 41k', 'Lunch three 42k'];
const SUM = 40000 + 41000 + 42000;
const saved = async (page) => (await apiCall(page, 'GET', '/transactions?limit=100')).filter(({ note }) => /^Lunch/.test(note));
const available = (page) => page.getByTestId('stat-available');
const digits = async (locator) => Number((await locator.textContent()).replace(/[^\d−-]/g, '').replace('−', '-'));

// From now on every request to the API waits until the server "wakes up", like one that a free host has put to sleep
async function putToSleep(page) {
  let wakeUp;
  const awake = new Promise((resolve) => (wakeUp = resolve));
  await page.route(API, async (route) => {
    await awake;
    await route.continue().catch(() => {}); // the page has given up on it meanwhile
  });
  return async () => {
    wakeUp();
    await page.unroute(API);
  };
}

test('while the server sleeps, the app opens with the last numbers and takes three transactions, which are saved once each', async ({ page }, testInfo) => {
  // A real minute on the phone: that is how long the free server needs
  const asleepFor = isPhone(testInfo) ? 60000 : 5000;
  test.setTimeout(asleepFor + 60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await register(page, testInfo, 'asleep');
  await addQuickly(page, 'Salary 10tr');
  await expect.poll(() => digits(available(page))).toBe(10000000);
  await expect.poll(async () => (await apiCall(page, 'GET', '/transactions')).length).toBe(1);
  await page.reload();
  await expect.poll(() => digits(available(page))).toBe(10000000);
  await page.waitForLoadState('networkidle');

  const wakeUp = await putToSleep(page);
  const sleptAt = Date.now();
  await page.reload();
  await expect.poll(() => digits(available(page)), { timeout: 3000 }).toBe(10000000);

  for (const line of LUNCHES) await addQuickly(page, line);
  await expect.poll(() => digits(available(page))).toBe(10000000 - SUM);
  await expect(page.getByText('3 changes saved here, waiting for the server')).toBeVisible();

  await page.waitForTimeout(Math.max(0, asleepFor - (Date.now() - sleptAt)));
  await wakeUp();
  await expect(page.getByText('waiting for the server')).toBeHidden({ timeout: 40000 });
  expect((await saved(page)).map(({ amount }) => amount).sort()).toEqual([40000, 41000, 42000]);
  await page.reload();
  await expect.poll(() => digits(available(page))).toBe(10000000 - SUM);
});

test('an answer that gets lost twice does not save anything twice', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await register(page, testInfo, 'twice');
  await page.goto('/transactions');
  let lost = 0;
  await page.route(/\/api\/transactions$/, async (route) => {
    if (route.request().method() !== 'POST' || lost >= 2) return route.fallback();
    lost += 1;
    await route.fetch(); // the API has it, and the app never hears of it
    return route.abort('connectionreset');
  });
  for (const line of LUNCHES) await addQuickly(page, line);
  await expect(rowsWith(page, 'Lunch')).toHaveCount(3);
  await expect(page.getByText('Waiting to sync')).toHaveCount(0, { timeout: 40000 });
  await expect.poll(async () => (await saved(page)).length, { timeout: 40000 }).toBe(3);
  expect(lost).toBe(2);
  await page.reload();
  await expect(rowsWith(page, 'Lunch')).toHaveCount(3);
  expect(await saved(page)).toHaveLength(3);
});

test('a transaction that was changed on another device meanwhile is not written over: both versions are there to choose', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await register(page, testInfo, 'conflict');
  await page.goto('/transactions');
  await addQuickly(page, 'Lunch 40k');
  await expect.poll(async () => (await saved(page)).length).toBe(1);
  const [{ _id, version }] = await saved(page);
  await page.reload();

  const wakeUp = await putToSleep(page);
  await rowsWith(page, 'Lunch').getByText('Lunch').click();
  await page.getByRole('dialog', { name: 'Transaction details' }).getByRole('button', { name: 'Edit', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Edit transaction' });
  await form.getByLabel('Amount').fill('60000');
  await form.getByRole('button', { name: 'Save changes' }).click();
  // The form has stopped waiting: from here on a refusal is a decision for later
  await expect(rowsWith(page, 'Lunch').getByText('Waiting to sync')).toBeVisible();
  await apiCall(page, 'PATCH', `/transactions/${_id}`, { amount: 50000, version });
  await wakeUp();

  await page.getByRole('button', { name: 'Review' }).click({ timeout: 40000 });
  const problems = page.getByRole('dialog', { name: '1 change needs your decision' });
  await expect(problems.getByRole('region', { name: 'On this device' })).toContainText('60,000');
  await expect(problems.getByRole('region', { name: 'On the server' })).toContainText('50,000');
  expect((await saved(page))[0].amount).toBe(50000);

  await problems.getByRole('button', { name: 'Keep mine' }).click();
  await expect.poll(async () => (await saved(page))[0].amount).toBe(60000);
});

test('what waits belongs to its account: it stays on the device after a log out and goes out after the next login', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const email = await register(page, testInfo, 'owner');
  // The categories have to be on the device before the server falls asleep
  await addQuickly(page, 'Breakfast 20k');
  const wakeUp = await putToSleep(page);
  await addQuickly(page, 'Lunch 40k');

  await openMenuIfNeeded(page);
  await page.getByTestId('account').click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await page.getByRole('dialog', { name: 'Log out now?' }).getByRole('button', { name: 'Log out, keep them here' }).click();
  await expect(page).toHaveURL(/\/(login|welcome)$/);
  await wakeUp();

  // Somebody else on the same device sees nothing of it, and it is not sent as theirs
  await register(page, testInfo, 'other');
  await page.goto('/transactions');
  await expect(page.getByRole('heading', { name: /^No transactions in / })).toBeVisible();
  expect(await saved(page)).toEqual([]);

  await page.evaluate(() => localStorage.removeItem('token'));
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect.poll(async () => (await saved(page)).length, { timeout: 40000 }).toBe(1);
});

test('"Try the demo" opens at once while the server sleeps, and what is added meanwhile goes into the real demo account', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await page.goto('/welcome');
  const wakeUp = await putToSleep(page);
  const note = `Cà phê ${testInfo.project.name}`;
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible({ timeout: 5000 });
  await expect.poll(() => digits(available(page))).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Quick add', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Quick add' });
  await dialog.getByLabel('Quick text').fill(`${note} 35k`);
  await dialog.getByRole('button', { name: 'Ăn uống' }).click();
  await dialog.getByRole('button', { name: 'Save transaction' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('1 change saved here, waiting for the server')).toBeVisible();

  // Loaded again, or another page by its address: the demo is still there, and so is what was added
  await page.goto('/transactions');
  await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
  await expect(page.getByText('1 change saved here, waiting for the server')).toBeVisible();

  await wakeUp();
  await expect(page.getByText('waiting for the server')).toBeHidden({ timeout: 40000 });
  const ours = (await apiCall(page, 'GET', '/transactions?limit=50')).filter((transaction) => transaction.note === note);
  expect(ours).toHaveLength(1);
  // Every visitor shares this account, and so do the other tests
  await apiCall(page, 'DELETE', `/transactions/${ours[0]._id}`);
});
