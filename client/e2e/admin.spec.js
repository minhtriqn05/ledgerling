import { expect, test } from '@playwright/test';
import { keepTheCode } from './helpers/account.js';
import { goTo, openMore } from './helpers/device.js';
import { API_URL } from './helpers/servers.js';

// The Admin page and who may open it.
// The API started by playwright.config.js (in-memory database) already holds one admin account (server/src/e2e.ts).
const ADMIN = { email: 'admin@e2e.test', password: 'secret123' };
const PASSWORD = 'secret123';

async function logIn(page, { email, password }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

// A normal account made through the API (faster than the form), unique per test and per project
async function newUser(page, testInfo, label) {
  const email = `e2e-${label}-${testInfo.project.name}-${Date.now()}@example.com`;
  const name = `Person ${label} ${testInfo.project.name}`;
  const response = await page.request.post(`${API_URL}/auth/register`, { data: { name, email, password: PASSWORD } });
  expect(response.status()).toBe(201);
  return { name, email, password: PASSWORD, token: (await response.json()).data.token };
}

const loginStatus = async (page, { email, password }) =>
  (await page.request.post(`${API_URL}/auth/login`, { data: { email, password } })).status();

const meStatus = async (page, token) =>
  (await page.request.get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })).status();

test('an admin sees the statistics, finds a user and disables and enables the account', { tag: '@smoke' }, async ({ page, browser, baseURL }, testInfo) => {
  test.slow(); // the whole life of an account, in two browsers
  const target = await newUser(page, testInfo, 'target');
  await logIn(page, ADMIN);

  // The Admin entry is in the menu
  await goTo(page, 'Admin');
  await expect(page).toHaveURL(/\/admin$/);

  // Number cards and the two charts
  const totals = page.getByRole('region', { name: 'Site totals' });
  await expect(totals.getByText('Users', { exact: true })).toBeVisible();
  await expect(totals.getByText('Wrote entries in the last 7 days')).toBeVisible();
  await expect(totals.getByText('Transactions', { exact: true })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Line chart: new users per day over the last 30 days' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Line chart: transactions per day over the last 30 days' })).toBeVisible();

  // Search finds the new account (the admin is in the list too, with nothing to change in its own sheet)
  await page.getByLabel('Search by name or email').fill(target.email);
  const row = page.getByRole('listitem').filter({ hasText: target.email });
  await expect(row).toHaveCount(1);
  await expect(row).not.toContainText('Disabled');
  await page.getByLabel('Search by name or email').fill(ADMIN.email);
  const adminRow = page.getByRole('listitem').filter({ hasText: ADMIN.email });
  await expect(adminRow).toHaveCount(1);
  await expect(adminRow).toContainText('You');
  await adminRow.getByRole('button').click();
  const ownSheet = page.getByRole('dialog').filter({ hasText: ADMIN.email });
  await expect(ownSheet.getByText('This account cannot be changed')).toBeVisible();
  await expect(ownSheet.getByRole('switch')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(ownSheet).toBeHidden();
  await page.getByLabel('Search by name or email').fill(target.email);
  await expect(row).toHaveCount(1);

  // Disable: nothing happens until the dialog is confirmed
  const change = async () => {
    await row.getByRole('button').click();
    await page.getByRole('dialog', { name: target.name }).getByRole('switch', { name: 'Lock the account' }).click();
  };
  await change();
  const dialog = page.getByRole('dialog', { name: 'Disable this account?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await loginStatus(page, target)).toBe(200);

  await change();
  await dialog.getByRole('button', { name: 'Disable', exact: true }).click();
  await expect(page.getByText(`${target.name} was disabled`)).toBeVisible();
  await expect(row).toContainText('Disabled');

  // The API agrees: no login (403), the old token is dead (401)
  expect(await loginStatus(page, target)).toBe(403);
  expect(await meStatus(page, target.token)).toBe(401);

  // And the person sees why on the login page
  const stranger = await browser.newContext();
  const loginPage = await stranger.newPage();
  await loginPage.goto(`${baseURL}/login`);
  await loginPage.getByLabel('Email').fill(target.email);
  await loginPage.getByLabel('Password', { exact: true }).fill(target.password);
  await loginPage.getByRole('button', { name: 'Log in' }).click();
  await expect(loginPage.getByRole('alert').filter({ hasText: 'This account has been disabled' })).toBeVisible();
  await stranger.close();

  // Enable again
  await change();
  await page.getByRole('dialog', { name: 'Enable this account?' }).getByRole('button', { name: 'Enable', exact: true }).click();
  await expect(page.getByText(`${target.name} was enabled`)).toBeVisible();
  await expect(row).not.toContainText('Disabled');
  expect(await loginStatus(page, target)).toBe(200);
});

test('a normal user has no Admin entry, is sent back from /admin and gets 403 from the API', async ({ page }, testInfo) => {
  const user = await newUser(page, testInfo, 'plain');
  await logIn(page, user);

  const more = await openMore(page);
  await expect(more.getByRole('link', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

  // Typing the address does not help: back to the Dashboard
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  // The API refuses on its own
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: `Bearer ${token}` };
  expect((await page.request.get(`${API_URL}/admin/stats`, { headers })).status()).toBe(403);
  expect((await page.request.get(`${API_URL}/admin/users`, { headers })).status()).toBe(403);
});

test('an admin makes a link for somebody who forgot the password, and it opens the account once', async ({ page, browser, baseURL }, testInfo) => {
  const target = await newUser(page, testInfo, 'forgetful');
  await logIn(page, ADMIN);
  await page.goto('/admin');
  await page.getByLabel('Search by name or email').fill(target.email);
  await page.getByRole('listitem').filter({ hasText: target.email }).getByRole('button').click();
  const sheet = page.getByRole('dialog', { name: target.name });
  await sheet.getByRole('button', { name: 'Make a link' }).click();
  const step = page.getByRole('dialog', { name: 'Forgot the password' });
  await step.getByLabel('Your password').fill(ADMIN.password);
  await step.getByRole('button', { name: 'Make a link' }).click();
  const link = await sheet.getByText(/\/reset-password#/).innerText();
  expect(link.startsWith(baseURL)).toBe(true);
  await page.keyboard.press('Escape');

  // On the device of that person
  const theirs = await browser.newContext();
  const phone = await theirs.newPage();
  await phone.goto(link);
  await expect(phone).toHaveURL(/\/reset-password$/); // the token does not stay in the address
  await phone.getByLabel('New password').fill('a-new-secret');
  await phone.getByRole('button', { name: 'Reset and log in' }).click();
  await keepTheCode(phone);
  await expect(phone.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await goTo(phone, 'Notifications');
  await expect(phone.getByText('Your password was reset')).toBeVisible();

  expect(await loginStatus(page, target)).toBe(401);
  expect(await loginStatus(page, { ...target, password: 'a-new-secret' })).toBe(200);
  expect(await meStatus(page, target.token)).toBe(401);

  // The link is used up
  await phone.evaluate(() => localStorage.removeItem('token'));
  await phone.goto('/about');
  await phone.goto(link);
  await phone.getByLabel('New password').fill('one-more-secret');
  await phone.getByRole('button', { name: 'Reset and log in' }).click();
  await expect(phone.getByRole('alert').filter({ hasText: 'already used' })).toBeVisible();
  await theirs.close();

  // What was done stands in the log, at the end of the page
  await page.getByRole('region', { name: 'Log' }).scrollIntoViewIfNeeded();
  await expect(page.getByText(`Made a password link for ${target.name}`).first()).toBeVisible();
});

test('someone who is not signed in is sent to the login page from /admin', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login$/);
});
