import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { goTo } from './helpers/device.js';
import { amountIn, choose, deleteRow, entrySheet, lineIn, openEntry, rowsWith, save } from './helpers/entry.js';
import { API_URL } from './helpers/servers.js';

const authHeaders = async (page) => ({ Authorization: `Bearer ${await page.evaluate(() => localStorage.getItem('token'))}` });

// Creates transactions through the API for the signed-in user. rows: [{ category: 'Food', amount, note, tags }]
async function seed(page, rows) {
  const headers = await authHeaders(page);
  const categories = (await (await page.request.get(`${API_URL}/categories`, { headers })).json()).data;
  const idOf = (name) => categories.find((c) => c.name === name)._id;

  for (const { category, ...rest } of rows) {
    const res = await page.request.post(`${API_URL}/transactions`, { headers, data: { categoryId: idOf(category), ...rest } });
    expect(res.status()).toBe(201);
  }
}

// Creates a template through the API
async function seedTemplate(page, { category, ...rest }) {
  const headers = await authHeaders(page);
  const categories = (await (await page.request.get(`${API_URL}/categories`, { headers })).json()).data;
  const res = await page.request.post(`${API_URL}/templates`, {
    headers,
    data: { categoryId: categories.find((c) => c.name === category)._id, ...rest },
  });
  expect(res.status()).toBe(201);
}

// How many transactions the user has this month, straight from the API
async function transactionCount(page) {
  const headers = await authHeaders(page);
  const res = await page.request.get(`${API_URL}/transactions?limit=100`, { headers });
  return (await res.json()).meta.total;
}

const chosenIn = (sheet, group) => sheet.getByRole('group', { name: group, exact: true }).getByRole('button', { pressed: true });

test('the N key opens the entry sheet, "coffee 35k #work" is understood and the open page shows it', async ({ page }, testInfo) => {
  await register(page, testInfo, 'nkey');
  await page.goto('/transactions');
  await expect(page.getByRole('heading', { name: /^No transactions in / })).toBeVisible();

  // 1. N opens the sheet
  await page.keyboard.press('n');
  const sheet = entrySheet(page);
  await expect(sheet).toBeVisible();

  // 2. One sentence is enough: the fields below show what was understood
  await lineIn(sheet).fill('coffee 35k #work');
  await expect(amountIn(sheet)).toHaveValue('35,000');
  await expect(chosenIn(sheet, 'Category')).toHaveText('Food');
  await expect(sheet.getByLabel('Note')).toHaveValue('coffee');
  await expect(sheet.getByRole('button', { name: 'Remove tag work' })).toBeVisible();

  // 3. Save: a toast, and the list behind the sheet has it at once
  await save(sheet);
  await expect(page.getByText('Transaction added')).toBeVisible();
  const row = rowsWith(page, 'coffee');
  await expect(row).toHaveCount(1);
  await expect(row.getByRole('button', { name: 'Filter by tag work' })).toBeVisible();
  await expect(row).toContainText('−35,000 ₫');
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  // The category is Food, with its picture
  await expect(row).toContainText('Food');
  await expect(row.getByTestId('category-mark')).toBeVisible();
});

test('the + button opens the entry sheet on any page; "salary 15tr yesterday" picks an income category and the day', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'fab');

  // The Dashboard has the button too
  const sheet = await openEntry(page);
  await lineIn(sheet).fill('salary 15tr yesterday');
  await expect(amountIn(sheet)).toHaveValue('15,000,000');
  await expect(sheet.getByRole('group', { name: 'Type' }).getByRole('button', { pressed: true })).toHaveText('Income');
  await expect(chosenIn(sheet, 'Category')).toHaveText('Salary');
  await expect(chosenIn(sheet, 'Date')).toHaveText('Yesterday');
  await save(sheet);
  const yesterday = new Date(Date.now() + 7 * 3600 * 1000 - 24 * 3600 * 1000).toISOString().slice(0, 10);

  // On the 1st of a month yesterday belongs to the month before: go there
  if (yesterday.slice(0, 7) !== new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7)) {
    await page.getByRole('button', { name: /previous month/i }).first().click();
  }

  // The income of the Dashboard has it, and in the list it is on that day
  await expect(page.getByTestId('stat-income')).toHaveText(/^15,000,000\s₫$/);
  await page.goto(`/transactions?month=${yesterday.slice(0, 7)}`);
  await expect(page.locator(`[data-testid="day-group"][data-day="${yesterday}"]`)).toContainText('15,000,000');
});

test('the default categories show their pictures, and a field edited by hand is kept', async ({ page }, testInfo) => {
  await register(page, testInfo, 'icons');
  const sheet = await openEntry(page);
  for (const name of ['Food', 'Health']) await expect(sheet.getByRole('button', { name, exact: true }).getByTestId('category-mark')).toBeVisible();

  await lineIn(sheet).fill('coffee 35k');
  await amountIn(sheet).fill('50000');
  await lineIn(sheet).fill('coffee 99k');
  await expect(amountIn(sheet)).toHaveValue('50,000');
});

test('a template chip saves a transaction in one click; "Save as template" makes the chip', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'templates');
  await seedTemplate(page, { name: 'Morning coffee', category: 'Food', amount: 35000, note: 'Coffee run' });
  await page.goto('/transactions');

  // 1. The chip: one click, no other field needed
  const sheet = await openEntry(page);
  await sheet.getByText('Add details').click();
  await sheet.getByRole('button', { name: /^Morning coffee/ }).click();
  await expect(page.getByText('Added "Morning coffee"')).toBeVisible();
  await expect(sheet).toBeHidden();
  await expect(rowsWith(page, 'Coffee run')).toContainText('−35,000 ₫');

  // 2. "Save as template" while something else is written down
  await openEntry(page);
  await amountIn(sheet).fill('60000');
  await choose(sheet, 'Category', 'Health');
  await sheet.getByLabel('Note').fill('Grab to work');
  await sheet.getByText('Add details').click();
  await sheet.getByLabel('Save as template').check();
  await sheet.getByLabel('Template name').fill('Commute');
  await save(sheet);
  await expect(rowsWith(page, 'Grab to work')).toHaveCount(1);

  // 3. Both templates are chips now; a click saves the new one
  await openEntry(page);
  await sheet.getByText('Add details').click();
  await expect(sheet.getByRole('button', { name: /^Morning coffee/ })).toBeVisible();
  await sheet.getByRole('button', { name: /^Commute/ }).click();
  await expect(sheet).toBeHidden();
  await expect(rowsWith(page, 'Grab to work')).toHaveCount(2);

  // 4. A template can be deleted from its chip
  await openEntry(page);
  await sheet.getByText('Add details').click();
  await sheet.getByRole('button', { name: 'Delete template Commute' }).click();
  const question = page.getByRole('dialog', { name: 'Delete this template?' });
  await expect(question).toContainText('Commute');
  await question.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(question).toBeHidden();
  await expect(sheet.getByRole('button', { name: /^Commute/ })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: /^Morning coffee/ })).toBeVisible();
});

test('a picture picked for a category shows on its tile and among the choices of an entry', async ({ page }, testInfo) => {
  await register(page, testInfo, 'catIcon');
  await page.goto('/categories');

  await page.getByRole('button', { name: 'New expense category' }).click();
  const form = page.getByRole('dialog', { name: 'New expense category' });
  await form.getByLabel('Name', { exact: true }).fill('Gym');
  // The dumbbell
  const icon = form.getByRole('button', { name: 'Health, icon 3' });
  await icon.click();
  await expect(icon).toHaveAttribute('aria-pressed', 'true');
  const picture = await icon.locator('img').getAttribute('src');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole('button', { name: 'Gym', exact: true }).locator('img')).toHaveAttribute('src', picture);

  const sheet = await openEntry(page);
  await expect(sheet.getByRole('button', { name: 'Gym', exact: true }).locator('img')).toHaveAttribute('src', picture);
});

test('tick rows, change their category, then delete the ticked ones after confirming', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'bulk');
  await seed(page, [
    { category: 'Food', amount: 10000, note: 'Lunch' },
    { category: 'Food', amount: 20000, note: 'Dinner' },
    { category: 'Food', amount: 30000, note: 'Snack' },
    { category: 'Home', amount: 40000, note: 'Water' },
  ]);
  await page.goto('/transactions');
  await expect(page.getByText('4 transactions', { exact: true })).toBeVisible();

  // 1. Nothing ticked: no bulk bar
  const bar = page.getByRole('region', { name: 'Bulk actions' });
  await expect(bar).toHaveCount(0);

  // 2. Tick two rows: the bar counts them and adds them up
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Select Lunch' }).check();
  await page.getByRole('checkbox', { name: 'Select Dinner' }).check();
  await expect(bar.getByRole('status')).toHaveText(/^2 entries, 30,000\s₫$/);

  // 3. Change category: the two rows move to Health, the others stay
  await bar.getByRole('button', { name: 'Change category' }).click();
  const categoryDialog = page.getByRole('dialog', { name: 'Change the category of 2 entries' });
  await categoryDialog.getByRole('button', { name: 'Health' }).click();
  await categoryDialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Moved 2 transactions to Health')).toBeVisible();
  await expect(categoryDialog).toBeHidden();
  await page.goto(`/transactions?category=${await categoryIdOf(page, 'Health')}`);
  await expect(page.getByText('2 transactions', { exact: true })).toBeVisible();
  await expect(rowsWith(page, 'Lunch')).toBeVisible();
  await expect(rowsWith(page, 'Dinner')).toBeVisible();

  // 4. The selection is gone after the reload; tick every row of the page, then delete
  await page.goto('/transactions');
  await expect(page.getByText('4 transactions', { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await bar.getByRole('button', { name: 'Select all' }).click();
  await expect(bar.getByRole('status')).toHaveText(/^4 entries, 100,000\s₫$/);
  await page.getByRole('checkbox', { name: 'Select Water' }).uncheck();
  await expect(bar.getByRole('status')).toHaveText(/^3 entries, 60,000\s₫$/);

  // 5. Delete asks first: Cancel keeps everything
  await bar.getByRole('button', { name: 'Delete', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete 3 transactions?' });
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText('4 transactions', { exact: true })).toBeVisible();

  await bar.getByRole('button', { name: 'Delete', exact: true }).click();
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Deleted 3 transactions')).toBeVisible();
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  await expect(rowsWith(page, 'Water')).toBeVisible();
  await expect(rowsWith(page, 'Lunch')).toHaveCount(0);
  await expect(bar).toHaveCount(0);
});

async function categoryIdOf(page, name) {
  const headers = await authHeaders(page);
  const categories = (await (await page.request.get(`${API_URL}/categories`, { headers })).json()).data;
  return categories.find((c) => c.name === name)._id;
}

test('delete a row, then Undo brings it back and it is never deleted', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await register(page, testInfo, 'undo');
  await seed(page, [
    { category: 'Food', amount: 10000, note: 'Lunch' },
    { category: 'Food', amount: 20000, note: 'Dinner' },
  ]);
  // The clock of the page runs as usual, but the test can move it forward
  await page.clock.install();
  await page.goto('/transactions');
  await expect(page.getByText('2 transactions', { exact: true })).toBeVisible();

  // 1. The row is gone at once, with an Undo button in the toast
  await deleteRow(page, testInfo, 'Lunch');
  await expect(rowsWith(page, 'Lunch')).toHaveCount(0);
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  await expect(page.getByText('Transaction deleted')).toBeVisible();
  // ... and nothing was deleted on the server yet
  expect(await transactionCount(page)).toBe(2);

  // 2. Undo: the row is back
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(rowsWith(page, 'Lunch')).toBeVisible();
  await expect(page.getByText('2 transactions', { exact: true })).toBeVisible();

  // 3. The 5 seconds are over: nothing asks the server to delete it
  const deletes = [];
  page.on('request', (request) => request.method() === 'DELETE' && deletes.push(request.url()));
  await page.clock.fastForward(6000);
  expect(await transactionCount(page)).toBe(2);
  expect(deletes).toEqual([]);
  await page.reload();
  await expect(rowsWith(page, 'Lunch')).toBeVisible();
});

test('a deleted row is really deleted after 5 seconds, also when the page was left', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await register(page, testInfo, 'undo2');
  await seed(page, [
    { category: 'Food', amount: 10000, note: 'Lunch' },
    { category: 'Food', amount: 20000, note: 'Dinner' },
    { category: 'Food', amount: 30000, note: 'Snack' },
  ]);
  await page.goto('/transactions');
  await expect(page.getByText('3 transactions', { exact: true })).toBeVisible();

  // 1. No Undo: the delete reaches the server by itself within a few seconds
  await deleteRow(page, testInfo, 'Lunch');
  await expect(rowsWith(page, 'Lunch')).toHaveCount(0);
  expect(await transactionCount(page)).toBe(3);
  await expect.poll(() => transactionCount(page), { timeout: 15000 }).toBe(2);

  // 2. The time goes on when the page is left: Undo is still on the screen, and without it the row is deleted all the same
  await expect(page.getByText('2 transactions', { exact: true })).toBeVisible();
  await deleteRow(page, testInfo, 'Dinner');
  await expect(rowsWith(page, 'Dinner')).toHaveCount(0);
  await goTo(page, 'Dashboard');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  expect(await transactionCount(page)).toBe(2);
  await expect.poll(() => transactionCount(page), { timeout: 15000 }).toBe(1);
});

test('keyboard shortcuts: ? lists them, / opens the search, N is ignored while typing', async ({ page }, testInfo) => {
  await register(page, testInfo, 'keys');

  // 1. ? opens the list, Escape closes it
  await page.keyboard.press('?');
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(shortcuts).toBeVisible();
  await expect(shortcuts.getByText('New entry')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(shortcuts).toBeHidden();

  // 2. / opens the search, with the cursor in it
  await page.keyboard.press('/');
  const search = page.getByTestId('command-input');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue(''); // the / was not typed into the box

  // 3. Typing "n" in the box types a letter; it does not open the entry sheet
  await page.keyboard.type('nn');
  await expect(search).toHaveValue('nn');
  await expect(entrySheet(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(search).toBeHidden();
  await page.goto('/transactions');
  const filter = page.getByRole('searchbox', { name: 'Search the transactions' });
  await filter.focus();
  await page.keyboard.type('nn');
  await expect(filter).toHaveValue('nn');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // 4. Outside a field, N opens the entry sheet; in it the key is just a letter, and Escape closes it
  await filter.blur();
  await page.keyboard.press('n');
  const sheet = entrySheet(page);
  await expect(sheet).toBeVisible();
  await lineIn(sheet).focus();
  await page.keyboard.type('n');
  await expect(lineIn(sheet)).toHaveValue('n');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('the lists show grey placeholders while they load', async ({ page }, testInfo) => {
  await register(page, testInfo, 'skeleton');
  // Slow the list down so the placeholder can be seen
  await page.route('**/api/transactions?*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/transactions');
  const loading = page.getByRole('status').filter({ hasText: 'Loading transactions…' });
  await expect(loading).toBeVisible();
  // The words are only for screen readers: what is drawn is the grey shapes
  await expect(loading.locator('span[aria-hidden="true"]').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /^No transactions in / })).toBeVisible();
});
