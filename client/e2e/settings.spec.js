import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PASSWORD, register } from './helpers/account.js';
import { chooseOption } from './helpers/controls.js';
import { goTo, logOut, openMore } from './helpers/device.js';
import { API_URL } from './helpers/servers.js';
import { settingsLine, themeButton } from './helpers/settings.js';

// What another device would do: sign in with the API and get its own token
async function otherDeviceToken(page, email, password = PASSWORD) {
  const response = await page.request.post(`${API_URL}/auth/login`, { data: { email, password } });
  expect(response.ok()).toBe(true);
  return (await response.json()).data.token;
}

// The status of GET /auth/me with a token: 200 while it works, 401 once it was ended
async function statusOf(page, token) {
  const response = await page.request.get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  return response.status();
}

async function myPreferences(page) {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const response = await page.request.get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  return (await response.json()).data.preferences;
}

test('a new name shows in the menu at once, and after a reload', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'name', 'Old Name');
  await goTo(page, 'Settings');

  // The name in the sheet of the menu, and closes it again
  const expectName = async (name) => {
    const more = await openMore(page);
    await expect(page.getByTestId('account-name')).toHaveText(name);
    await page.keyboard.press('Escape');
    await expect(more).toBeHidden();
  };
  await expectName('Old Name');

  // The save button comes with the first change
  const name = page.getByLabel('Name shown');
  const save = page.getByRole('main').getByRole('button', { name: 'Save', exact: true });
  await expect(name).toHaveValue('Old Name');
  await expect(save).toHaveCount(0);

  // An empty name is refused
  await name.fill('   ');
  await save.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Please enter your name.' })).toBeVisible();

  await name.fill('Brand New Name');
  await save.click();
  await expect(page.getByText('Name updated')).toBeVisible();
  await expect(save).toHaveCount(0);

  // The menu changed without a reload
  await expectName('Brand New Name');

  await page.reload();
  await expect(name).toHaveValue('Brand New Name');
  await expectName('Brand New Name');
});

test('a new account follows the device; another theme is applied at once, kept after F5, and follows the account to another device', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const email = await register(page, testInfo, 'theme');
  const html = page.locator('html');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto('/settings/appearance');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(themeButton(page, 'System')).toHaveAttribute('aria-pressed', 'true');

  // Dark: the page changes colors at once
  const lightBackground = await background();
  await themeButton(page, 'Dark').click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(themeButton(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
  const darkBackground = await background();
  expect(darkBackground).not.toBe(lightBackground);
  expect(await page.evaluate(() => localStorage.getItem('ledgerling.theme'))).toBe('dark');
  await expect.poll(async () => (await myPreferences(page)).theme).toBe('dark');

  // F5: still dark, and Dark is still the chosen one
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(themeButton(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
  expect(await background()).toBe(darkBackground);

  // The charts are read in this theme too: the Reports page opens without an error
  await page.goto('/reports?tab=yearly');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'Reports', level: 1 })).toBeVisible();

  // Another device has no theme in localStorage: after signing in it gets the one saved on the account
  await logOut(page);
  await expect(page).toHaveURL(/\/login$/);
  await page.evaluate(() => localStorage.removeItem('ledgerling.theme'));
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  // The login sends the person back to the page they were on (Reports)
  await expect(page.getByRole('heading', { name: 'Reports', level: 1 })).toBeVisible();
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // Back to light
  await page.goto('/settings/appearance');
  await themeButton(page, 'Light').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('the buttons in the sheet of the menu change the theme and save it on the account', async ({ page }, testInfo) => {
  await register(page, testInfo, 'toggle');
  const html = page.locator('html');
  await openMore(page);
  await expect(themeButton(page, 'System')).toHaveAttribute('aria-pressed', 'true');

  await themeButton(page, 'Dark').click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(themeButton(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await myPreferences(page)).theme).toBe('dark');

  await themeButton(page, 'Light').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect.poll(async () => (await myPreferences(page)).theme).toBe('light');
});

test('system theme follows the device', async ({ page }, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await register(page, testInfo, 'system');
  await page.goto('/settings/appearance');
  await themeButton(page, 'Light').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await themeButton(page, 'System').click();
  await expect(themeButton(page, 'System')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('change the password, then log in with the new one (the old token stops working)', { tag: '@smoke' }, async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'password');
  const oldToken = await otherDeviceToken(page, email);
  expect(await statusOf(page, oldToken)).toBe(200);

  await page.goto('/settings/security');
  await page.getByRole('button', { name: 'Change password' }).click();
  const form = page.getByRole('dialog', { name: 'Change password' });
  const submit = form.getByRole('button', { name: 'Change password' });
  const current = form.getByLabel('Current password');
  const next = form.getByLabel('New password', { exact: true });
  const repeat = form.getByLabel('Repeat new password');

  // The strength bar follows the typing
  await next.fill('abc');
  await expect(page.getByText('Password strength: Weak')).toBeVisible();
  await next.fill('Password1');
  await expect(page.getByText('Password strength: Medium')).toBeVisible();
  await next.fill('Correct-Horse-42');
  await expect(page.getByText('Password strength: Strong')).toBeVisible();

  // A wrong current password is refused and this device stays signed in
  await current.fill('not-my-password');
  await repeat.fill('Correct-Horse-42');
  await submit.click();
  await expect(form.getByRole('alert').filter({ hasText: 'The password is incorrect' })).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/security$/);

  // Two different new passwords are refused before the server is asked
  await current.fill(PASSWORD);
  await repeat.fill('Correct-Horse-43');
  await submit.click();
  await expect(form.getByRole('alert').filter({ hasText: "The two new passwords don't match." })).toBeVisible();

  // Now the right ones
  await repeat.fill('Correct-Horse-42');
  await submit.click();
  await expect(page.getByText('Password changed. Other devices were logged out.')).toBeVisible();
  await expect(form).toBeHidden();

  // This device got a new token: it is still signed in after a reload. The other device's token is dead.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  expect(await statusOf(page, oldToken)).toBe(401);

  // Log out, the old password no longer works, the new one does
  await logOut(page);
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Invalid email or password' })).toBeVisible();

  await page.getByLabel('Password', { exact: true }).fill('Correct-Horse-42');
  await page.getByRole('button', { name: 'Log in' }).click();
  // The login sends the person back to the page they were on (Settings)
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
});

test('log out of all other devices keeps this one signed in', async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'sessions');
  const otherDevice = await otherDeviceToken(page, email);
  expect(await statusOf(page, otherDevice)).toBe(200);

  await page.goto('/settings/security');
  await page.getByRole('button', { name: 'Log out of all other devices' }).click();
  await expect(page.getByText('Logged out of all other devices.')).toBeVisible();
  expect(await statusOf(page, otherDevice)).toBe(401);

  // Still signed in here, also after a reload and on another page
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await page.goto('/transactions');
  await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
});

test('the week can start on Sunday, and the calendar in Reports follows', async ({ page }, testInfo) => {
  await register(page, testInfo, 'week');
  const weekdays = page.getByRole('main').locator('span[aria-hidden="true"]').filter({ hasText: /^[A-Z][a-z]{2}$/ });
  const firstDay = (name) => settingsLine(page, 'Week starts on').getByRole('button', { name, exact: true });

  await page.goto('/reports?tab=calendar');
  await expect(weekdays.first()).toHaveText('Mon');

  await page.goto('/settings/preferences');
  await firstDay('Sunday').click();
  await expect(firstDay('Sunday')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await myPreferences(page)).weekStartsOn).toBe('sunday');

  await page.goto('/reports?tab=calendar');
  await expect(weekdays.first()).toHaveText('Sun');
  await expect(weekdays.last()).toHaveText('Sat');

  // Back to Monday
  await page.goto('/settings/preferences');
  await firstDay('Monday').click();
  await expect.poll(async () => (await myPreferences(page)).weekStartsOn).toBe('monday');
});

test('the language chosen in Settings is saved on the account and comes back on another device', async ({ page }, testInfo) => {
  await register(page, testInfo, 'language');
  await page.goto('/settings');
  await chooseOption(page.getByTestId('language-select').filter({ visible: true }), 'Deutsch');
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
  await expect.poll(async () => (await myPreferences(page)).language).toBe('de');

  // Another device: no language in localStorage. The account's language is applied once the user is known.
  await page.evaluate(() => localStorage.removeItem('ledgerling.language'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});

test('download my data: a JSON file with the profile and the data, never the password hash', async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'export');
  await page.goto('/settings/data');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download a copy' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^ledgerling-data-\d{4}-\d{2}-\d{2}\.json$/);

  const text = await readFile(await download.path(), 'utf8');
  const data = JSON.parse(text);
  expect(data.profile.email).toBe(email);
  expect(data.categories.length).toBeGreaterThan(0);
  expect(Object.keys(data)).toEqual(
    expect.arrayContaining(['profile', 'categories', 'transactions', 'budgets', 'recurringRules', 'goals', 'debts', 'templates'])
  );
  expect(text).not.toContain('passwordHash');
});

test('delete the account: the button needs DELETE and the password, then everything is gone', { tag: '@smoke' }, async ({ page }, testInfo) => {
  const email = await register(page, testInfo, 'delete');
  await page.goto('/settings/danger');
  await settingsLine(page, 'Danger zone').getByRole('button', { name: 'Delete' }).click();

  const dialog = page.getByRole('dialog', { name: 'Danger zone' });
  const confirmWord = dialog.getByLabel('Type DELETE to confirm');
  const password = dialog.getByLabel('Your password');
  const button = dialog.getByRole('button', { name: 'Delete my account' });

  await expect(button).toBeDisabled();
  await confirmWord.fill('delete');
  await password.fill(PASSWORD);
  await expect(button).toBeDisabled(); // lower case does not count
  await confirmWord.fill('DELETE');
  await expect(button).toBeEnabled();

  // A wrong password is refused, and the person stays signed in
  await password.fill('wrong-password');
  await button.click();
  await expect(dialog.getByRole('alert').filter({ hasText: 'The password is incorrect' })).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/danger$/);

  // The right one deletes the account and logs out
  await password.fill(PASSWORD);
  await button.click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Your account was deleted.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

  // The account does not exist any more
  const login = await page.request.post(`${API_URL}/auth/login`, { data: { email, password: PASSWORD } });
  expect(login.status()).toBe(401);
});
