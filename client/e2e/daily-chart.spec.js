import { expect, test } from '@playwright/test';
import { isPhone } from './helpers/device.js';
import { API_URL } from './helpers/servers.js';

// The expense chart of the Dashboard: by month (as before) or by day, one column per day with the money really spent and
// the money set aside for savings in two colors.

async function register(page, testInfo, label) {
  const email = `e2e-daily-${label}-${testInfo.project.name}-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill('Chart Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

// Calls the API as the signed-in user, for the setup that is not what the test is about
async function apiCall(page, method, path, data) {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const response = await page.request.fetch(`${API_URL}${path}`, {
    method,
    data,
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok(), `${method} ${path}`).toBe(true);
  return (await response.json()).data;
}

// The month that is `offset` months from the current one in Vietnam time, "YYYY-MM"
function monthFromNow(offset) {
  const [year, month] = new Date(Date.now() + 7 * 3600 * 1000).toISOString().split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
}

// "1,000,000 ₫" and nothing else (the space before ₫ is a non-breaking one)
const vnd = (amount) => new RegExp(`^${amount.toLocaleString('en-US')}\\s₫$`);

// All the days of last month have passed, whatever the day of the test run
const lastMonth = () => monthFromNow(-1);

test('by day: a column for every day in two colors, and a click shows the total and the transactions of that day', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'click');

  // The 10th of last month: 150,000 spent, 100,000 set aside, and an income that is in no expense total. The 20th: 50,000.
  const month = lastMonth();
  const [year, monthNumber] = month.split('-').map(Number);
  const dayCount = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const categories = await apiCall(page, 'GET', '/categories');
  const idOf = (name) => categories.find((category) => category.name === name)._id;
  const add = (name, amount, day, note) =>
    apiCall(page, 'POST', '/transactions', { categoryId: idOf(name), amount, note, date: `${month}-${day}T12:00:00+07:00` });
  await add('Salary', 2000000, '10', 'Monthly pay');
  await add('Food', 150000, '10', 'Dinner with friends');
  await add('Health', 50000, '20', 'Vitamins');
  const goal = await apiCall(page, 'POST', '/goals', { name: 'Trip', targetAmount: 5000000, color: '#4A9FE3' });
  await apiCall(page, 'POST', `/goals/${goal._id}/contributions`, { amount: 100000, date: `${month}-10` });

  // 1. The chart by month is still the first one shown; the switch turns it into the chart by day
  await page.reload();
  const card = page.locator('[data-card="dashboard.expenseByMonth"]');
  await expect(card.getByRole('heading', { name: 'Expense by month' })).toBeVisible();
  await card.getByRole('button', { name: 'By day' }).click();
  await expect(card.getByRole('heading', { name: 'Expense by day' })).toBeVisible();

  // 2. Another month can be chosen for this chart alone: the totals of its two colors, and one column per day
  await card.getByRole('button', { name: /previous month/i }).click();
  await expect(card.getByTestId('daily-spent')).toHaveText(vnd(200000));
  await expect(card.getByTestId('daily-saved')).toHaveText(vnd(100000));
  const days = card.getByRole('toolbar', { name: /^Spending on each day of / }).getByRole('button');
  await expect(days).toHaveCount(dayCount);
  // A day without spending is there too, at 0
  await expect(days.nth(0)).toHaveAccessibleName(/: no spending$/);
  await expect(days.nth(0)).toContainText('0₫');
  await expect(days.nth(9)).toHaveAccessibleName(/: 250,000\s₫ \(spent 150,000\s₫, savings 100,000\s₫\)$/);

  // 3. On a phone the columns are wide enough to touch, so the chart scrolls sideways; the page itself does not
  if (isPhone(testInfo)) {
    const scrolls = await days.nth(0).evaluate((button) => {
      let element = button.parentElement;
      while (element && getComputedStyle(element).overflowX !== 'auto') element = element.parentElement;
      return element ? element.scrollWidth - element.clientWidth : 0;
    });
    expect(scrolls).toBeGreaterThan(100);
  }
  expect(await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth)).toBeLessThanOrEqual(1);

  // 4. The 10th: its total, the two expenses it is made of, and the income apart
  await days.nth(9).click();
  await expect(days.nth(9)).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('day-total')).toHaveText(vnd(250000));
  await expect(card.getByText('Dinner with friends')).toBeVisible();
  await expect(card.getByText(/^Saved 100,000\s₫ for Trip$/)).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Other transactions of the day (not in the total)' })).toBeVisible();
  await expect(card.getByText('Monthly pay')).toBeVisible();
  await expect(card.getByText('Vitamins')).toHaveCount(0);

  // 5. The choice is kept after F5
  await page.reload();
  await expect(card.getByRole('heading', { name: 'Expense by day' })).toBeVisible();
  await card.getByRole('button', { name: /previous month/i }).click();
  await days.nth(19).click();
  await expect(card.getByTestId('day-total')).toHaveText(vnd(50000));

  // 6. "View all" opens the transactions of exactly that day
  await card.getByRole('button', { name: 'View all' }).click();
  await expect(page).toHaveURL(new RegExp(`/transactions\\?from=${month}-20&to=${month}-20$`));
  await expect(page.getByText('Vitamins').filter({ visible: true })).toBeVisible();
});

test('by month: the columns stand on the bottom, also when a month took back more savings than it spent', async ({ page }, testInfo) => {
  await register(page, testInfo, 'below');
  const food = (await apiCall(page, 'GET', '/categories')).find((category) => category.name === 'Food');
  const spend = (amount, month) =>
    apiCall(page, 'POST', '/transactions', { categoryId: food._id, amount, date: `${month}-02T12:00:00+07:00` });
  await spend(3500000, monthFromNow(-3));
  await spend(200000, monthFromNow(-1));
  const cash = (await apiCall(page, 'GET', '/wallets')).find((wallet) => wallet.isDefault);
  await apiCall(page, 'PATCH', `/wallets/${cash._id}`, { initialBalance: 9000000 });
  const goal = await apiCall(page, 'POST', '/goals', { name: 'Trip', targetAmount: 5000000, color: '#4A9FE3' });
  await apiCall(page, 'POST', `/goals/${goal._id}/contributions`, { amount: 2000000, date: `${monthFromNow(-2)}-10` });
  await apiCall(page, 'POST', `/goals/${goal._id}/contributions`, { amount: -2000000, date: `${monthFromNow(-1)}-10` });

  // The expenses of the last four months: 3,500,000, 2,000,000 set aside, 200,000 - 2,000,000, and nothing yet
  await page.reload();
  const chart = page.getByRole('img', { name: 'Expense of the last 6 months' });
  await expect(chart.getByText('3.5M')).toBeVisible();
  // Each column is drawn on a track of the full height: the two end at the same place
  const bottoms = () =>
    chart.evaluate((element) => {
      const bottomOf = (rect) => Math.round(rect.getBoundingClientRect().bottom);
      const tracks = [...element.querySelectorAll('.recharts-bar-background-rectangle')].map(bottomOf);
      const columns = [...element.querySelectorAll('.recharts-bar-rectangle rect[rx]')].filter((rect) => rect.getAttribute('height') !== '3').map(bottomOf);
      return { tracks: tracks.length, base: Math.max(...tracks), columns };
    });
  await expect(async () => {
    const { tracks, base, columns } = await bottoms();
    expect(tracks).toBe(6);
    expect(columns).toHaveLength(2);
    for (const bottom of columns) expect(Math.abs(bottom - base)).toBeLessThanOrEqual(1);
  }).toPass({ timeout: 10000 });
});
