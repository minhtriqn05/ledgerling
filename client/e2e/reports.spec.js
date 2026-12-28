import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { goTo } from './helpers/device.js';
import { rowsWith } from './helpers/entry.js';

// A day in Vietnam time: 0 = today
function today() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Adds transactions through the API: [{ category: 'Food', amount, date: ISO text, note }]
async function seed(page, rows) {
  const categories = await apiCall(page, 'GET', '/categories');
  for (const row of rows) {
    const category = categories.find((c) => c.name === row.category);
    await apiCall(page, 'POST', '/transactions', {
      categoryId: category._id,
      amount: row.amount,
      date: row.date,
      note: row.note ?? '',
    });
  }
}

// The numbers worked out by hand (all in 2025, so they never change with the date of the test run):
//   September 2025: income 10,000,000 · expense 800,000
//   October 2025:   income 12,000,000 · expense 1,000,000 (10 Oct, "Big dinner") + 50,000 (23:30 on 31 Oct, "Taxi late")
//                   = 1,050,000 · balance 10,950,000
//   changes: income +20%, expense (1.05M - 0.8M) / 0.8M = +31.3%, balance 10,950,000 - 9,200,000 = +1,750,000 ₫
//   the year 2025: income 22,000,000 · expense 1,850,000 · balance 20,150,000 · highest-spending month: October
const OCTOBER = [
  { category: 'Salary', amount: 10000000, date: '2025-09-01T08:00:00+07:00', note: 'September salary' },
  { category: 'Food', amount: 800000, date: '2025-09-10T12:00:00+07:00', note: 'September food' },
  { category: 'Salary', amount: 12000000, date: '2025-10-01T08:00:00+07:00', note: 'October salary' },
  { category: 'Food', amount: 1000000, date: '2025-10-10T19:00:00+07:00', note: 'Big dinner' },
  { category: 'Entertainment', amount: 50000, date: '2025-10-31T23:30:00+07:00', note: 'Taxi late' },
];

test('open Reports, switch the three reports, and press a day of the calendar to see what it is made of', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'tabs');
  await seed(page, OCTOBER);

  // 1. Reports is in the menu; a month without data shows an empty state, not an error
  await goTo(page, 'Reports');
  await page.goto('/reports?month=2025-02');
  await expect(page.getByRole('heading', { name: 'No income or expenses in February 2025' })).toBeVisible();

  // 2. Monthly: the numbers match the hand-made ones, with the change from September
  await page.goto('/reports?month=2025-10');
  const report = (name) => page.getByRole('group', { name: 'Report type' }).getByRole('button', { name, exact: true });
  await expect(report('Month')).toHaveAttribute('aria-pressed', 'true');
  const totals = page.getByRole('region', { name: 'Compared to last month' });
  await expect(totals.getByText(/^12,000,000\s₫$/)).toBeVisible();
  await expect(totals.getByText(/^1,050,000\s₫$/)).toBeVisible();
  await expect(totals.getByText(/^10,950,000\s₫$/)).toBeVisible();
  await expect(totals.getByText('Up 20% from the same period last month')).toBeAttached();
  await expect(totals.getByText('Up 31.3% from the same period last month')).toBeAttached();
  await expect(totals.getByText(/^Up 1,750,000\s₫ from the same period last month$/)).toBeAttached();
  // 1,050,000 / 31 days = 33,870.97 -> 33,871
  await expect(totals.getByText(/^33,871\s₫$/)).toBeVisible();

  // The categories with their share, and what is worth knowing
  await expect(page.getByTestId('category-total').filter({ hasText: 'Food' })).toHaveText(/^Food\s*1,000,000\s₫\s*95% of the spending, 200,000\s₫ more than the same period last month$/);
  await expect(page.getByRole('heading', { name: 'Worth knowing' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Your largest expense was 1,000,000\s₫ on Food \(10 Oct\)/ })).toBeVisible();

  // 3. The year
  await report('Year').click();
  await expect(page).toHaveURL(/tab=yearly/);
  await expect(report('Year')).toHaveAttribute('aria-pressed', 'true');
  const yearTotals = page.getByRole('group', { name: 'The whole year' });
  await expect(yearTotals.getByText(/^22,000,000\s₫$/)).toBeVisible();
  await expect(yearTotals.getByText(/^1,850,000\s₫$/)).toBeVisible();
  await expect(yearTotals.getByText(/^20,150,000\s₫$/)).toBeVisible();
  await expect(page.getByText(/^October cost the most, 1,050,000\s₫\.$/)).toBeVisible();
  // The year picker moves to an empty year
  await page.getByRole('button', { name: 'Previous year' }).click();
  await expect(page.getByRole('heading', { name: 'No income or expenses in 2024' })).toBeVisible();
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(yearTotals).toBeVisible();

  // 4. Calendar: the month is the same one as in the report of the month
  await report('Calendar').click();
  await expect(page).toHaveURL(/tab=calendar/);
  await expect(page).toHaveURL(/month=2025-10/);
  // 10 Oct and 31 Oct have an expense
  await expect(page.getByText('29 days without spending a đồng.')).toBeVisible();
  // 1 Oct 2025 is a Wednesday, so Mon and Tue come before it; the grid starts on Monday
  const weekdayNames = await page.locator('[aria-label="Calendar of October 2025"] > span[aria-hidden="true"]').allTextContents();
  expect(weekdayNames.slice(0, 7)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  // 31 days, each one a button that says what was spent
  const days = page.getByRole('group', { name: 'Calendar of October 2025' }).getByRole('button');
  await expect(days).toHaveCount(31);
  await expect(days.nth(0)).toHaveAccessibleName(/1 October 2025: no spending$/);

  // 5. A press on a day shows its transactions, the income apart. The 23:30 expense on the last day is on 31 October, not on 1 November.
  const list = page.getByTestId('day-list');
  await expect(days.nth(30)).toHaveAccessibleName(/31 October 2025: spent 50,000\s₫$/);
  await expect(list.getByRole('button')).toHaveText([/Taxi late.*50,000\s₫/]);
  await days.nth(9).click();
  await expect(days.nth(9)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('day-total')).toHaveText(/^1,000,000\s₫$/);
  await expect(list.getByRole('button')).toHaveText([/Big dinner.*1,000,000\s₫/]);
  await days.nth(0).click();
  await expect(list.getByRole('button')).toHaveText([/October salary.*\+12,000,000\s₫/]);

  // 6. The rest of what can be done with one is in its details
  await list.getByRole('button').click();
  await expect(page.getByRole('dialog', { name: 'October salary' })).toBeVisible();
});

test('what is worth knowing about the month leads to the matching page', async ({ page }, testInfo) => {
  await register(page, testInfo, 'insights');
  // One expense today, so there is something to say
  await seed(page, [{ category: 'Food', amount: 45000, date: `${today()}T12:00:00+07:00`, note: 'Lunch today' }]);

  await page.goto('/reports');
  await expect(page.getByRole('heading', { name: 'Worth knowing' })).toBeVisible();
  const tip = page.getByRole('link', { name: /Your largest expense was 45,000\s₫ on Food/ });
  await expect(tip).toBeVisible();

  await tip.click();
  await expect(page).toHaveURL(new RegExp(`/transactions\\?from=${today()}&to=${today()}$`));
  await expect(rowsWith(page, 'Lunch today')).toHaveCount(1);
});

test('the Print button opens the print dialog of the browser', async ({ page }, testInfo) => {
  await register(page, testInfo, 'print');
  await page.goto('/reports');

  // window.print() would block a headless browser, so replace it with a counter
  await page.evaluate(() => {
    window.printCalls = 0;
    window.print = () => {
      window.printCalls += 1;
    };
  });
  await page.getByRole('button', { name: 'Print' }).click();
  expect(await page.evaluate(() => window.printCalls)).toBe(1);

  // On paper the menu and the controls are gone, the report stays
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
  await expect(page.getByRole('group', { name: 'Report type' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Reports', level: 1 })).toBeVisible();
  await expect(page.getByTestId('menu')).toBeHidden();
  await expect(page.getByTestId('bottom-bar')).toBeHidden();
});
