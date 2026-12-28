import { expect, test } from '@playwright/test';
import { isPhone } from './device.js';
import { API_URL } from './servers.js';

export const PASSWORD = 'secret123';

// A new account, with the page signed in to it and on the Dashboard: every test and every browser gets its own, so its
// numbers are its own. It is made through the API, because filling in the form each time took longer than many of the
// tests; main-flow.spec.js tests the form. Gives the email of the account.
export async function register(page, testInfo, label, name = 'Test Person') {
  const email = `e2e-${label}-${testInfo.project.name}-${crypto.randomUUID().slice(0, 13)}@example.com`;
  const response = await page.request.post(`${API_URL}/auth/register`, { data: { name, email, password: PASSWORD } });
  expect(response.ok(), 'POST /auth/register').toBe(true);
  const { token } = (await response.json()).data;

  // Before the first script of the app, and once only: a later page of the test keeps what the app did (a logout)
  await page.addInitScript((value) => {
    if (sessionStorage.getItem(`signed in ${value}`)) return;
    sessionStorage.setItem(`signed in ${value}`, '1');
    localStorage.setItem('token', value);
  }, token);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  return email;
}

// The code that a new account shows before the app opens. Gives it.
export async function keepTheCode(page, words = { title: 'Keep this code safe', kept: 'I have kept the code' }) {
  await expect(page.getByRole('heading', { name: words.title, level: 1 })).toBeVisible();
  const code = await page.getByText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/).innerText();
  await page.getByRole('button', { name: words.kept }).click();
  return code;
}

// The shared demo account with its months of data, opened like a visitor does it. A finger on a phone: a mouse click would leave
// Playwright's mouse over the page, and Chrome then ignores the hover of later taps (a tap on the donut showed no tooltip).
export async function openDemo(page) {
  await page.goto('/welcome');
  const button = page.getByRole('button', { name: 'Try the demo' });
  await (isPhone(test.info()) ? button.tap() : button.click());
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  // A server that takes long is not waited for: the app opens with packed numbers (src/context/earlyDemo.ts). A test wants the real account.
  await page.waitForFunction(() => localStorage.getItem('token') !== null);
}

// Calls the API as the signed-in user, for the setup that is not what the test is about. Gives the data of the answer.
export async function apiCall(page, method, path, data) {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const response = await page.request.fetch(`${API_URL}${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } });
  expect(response.ok(), `${method} ${path}`).toBe(true);
  return (await response.json()).data;
}
