import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { rowsWith } from './helpers/entry.js';

// The expense chart of the Dashboard: by day or by month, one column per day with the money really spent and
// the money set aside for savings in two colors.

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

  // 1. The chart of this month is there first, by day; the switch turns it into the chart by month
  await page.reload();
  const card = page.getByRole('region', { name: /^(Which days the money went|The last six months)$/ });
  await expect(card.getByRole('heading', { name: 'Which days the money went' })).toBeVisible();
  await card.getByRole('button', { name: 'By month' }).click();
  await expect(card.getByRole('heading', { name: 'The last six months' })).toBeVisible();
  await expect(card.getByRole('toolbar').getByRole('button')).toHaveCount(6);
  await card.getByRole('button', { name: 'By day' }).click();

  // 2. Another month: one column per day
  await page.getByRole('button', { name: 'Previous month' }).click();
  const days = card.getByRole('toolbar', { name: /^Spending on each day of / }).getByRole('button');
  await expect(days).toHaveCount(dayCount);
  // A day without spending is there too, at 0
  await expect(days.nth(0)).toHaveAccessibleName(/: no spending$/);
  await expect(days.nth(9)).toHaveAccessibleName(/: 250,000\s₫ \(spent 150,000\s₫, savings 100,000\s₫\)$/);

  // 3. Every column is on the screen, also on a phone, where a finger can slide over them
  const { width } = page.viewportSize();
  for (const one of [days.first(), days.last()]) {
    const box = await one.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
  expect(await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth)).toBeLessThanOrEqual(1);

  // A finger, or the mouse, that slides over the chart reads every day on its way
  await card.getByRole('toolbar').scrollIntoViewIfNeeded();
  const [from, to] = [await days.nth(4).boundingBox(), await days.nth(7).boundingBox()];
  const middle = ({ x, width: wide }) => x + wide / 2;
  await page.mouse.move(middle(from), from.y + 40);
  await page.mouse.down();
  await expect(days.nth(4)).toHaveAttribute('aria-pressed', 'true');
  for (const index of [5, 6, 7]) {
    await page.mouse.move(middle(await days.nth(index).boundingBox()), to.y + 40);
    await expect(days.nth(index)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.mouse.up();

  // 4. The 10th: its total, the two expenses it is made of, and the income apart
  await days.nth(9).click();
  await expect(days.nth(9)).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('spending-total')).toHaveText(vnd(250000));
  await expect(card.getByTestId('spending-actual')).toHaveText(vnd(150000));
  await expect(card.getByTestId('spending-saving')).toHaveText(vnd(100000));
  await expect(card.getByText('Dinner with friends')).toBeVisible();
  await expect(card.getByText(/^Saved 100,000\s₫ for Trip$/)).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Other transactions of the day (not in the total)' })).toBeVisible();
  await expect(card.getByText('Monthly pay')).toBeVisible();
  await expect(card.getByText('Vitamins')).toHaveCount(0);

  // 5. Another day: its own numbers. Its transaction opens with all there is to know.
  await days.nth(19).click();
  await expect(card.getByTestId('spending-total')).toHaveText(vnd(50000));
  await expect(card.getByText('Dinner with friends')).toHaveCount(0);
  await card.getByRole('button', { name: /^Vitamins/ }).click();
  await expect(page.getByRole('dialog', { name: 'Vitamins' })).toBeVisible();
  await page.keyboard.press('Escape');

  // 6. The way it is shown is kept after F5
  await card.getByRole('button', { name: 'By month' }).click();
  await page.reload();
  await expect(card.getByRole('heading', { name: 'The last six months' })).toBeVisible();

  // 7. The total leads to the expenses of that month
  await page.getByRole('button', { name: 'Previous month' }).click();
  await page.getByTestId('stat-expense').click();
  await expect(page).toHaveURL(new RegExp(`/transactions\\?month=${month}&kind=expense$`));
  await expect(rowsWith(page, 'Vitamins')).toHaveCount(1);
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
  await page.getByRole('button', { name: 'By month' }).click();
  const chart = page.getByRole('toolbar', { name: 'Expense of the last 6 months' });
  await expect(chart.getByRole('button')).toHaveCount(6);
  await expect(chart.getByRole('button').nth(2)).toContainText('3.5M');
  // Each column is drawn in a tube of the full height: the two end at the same place
  await expect(async () => {
    const bottoms = await chart.evaluate((element) => {
      const bottomOf = (rect) => Math.round(rect.getBoundingClientRect().bottom);
      return [...element.querySelectorAll('button')].map((button) => {
        const parts = [...button.querySelectorAll('i')].map(bottomOf);
        return { tube: bottomOf(button.querySelector('i, em').parentElement), column: parts.length > 0 ? Math.max(...parts) : null };
      });
    });
    expect(new Set(bottoms.map(({ tube }) => tube)).size).toBe(1);
    const columns = bottoms.filter(({ column }) => column !== null);
    expect(columns.length).toBeGreaterThanOrEqual(2);
    for (const { tube, column } of columns) expect(Math.abs(column - tube)).toBeLessThanOrEqual(1);
  }).toPass({ timeout: 10000 });
});
