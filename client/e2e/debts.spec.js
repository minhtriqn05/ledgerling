import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { addEntry, amountIn, choose, entrySheet, openEntry, rowsWith, save } from './helpers/entry.js';

// Debts: money that is borrowed and lent, paid back from any page and on the Debts page. The first test plays
// the worked example of the requirements: one account that starts with 10,000,000 ₫, together with savings and a budget.

// "1,000,000 ₫" and nothing else (the space before ₫ is a non-breaking one)
const vnd = (amount) => new RegExp(`^${amount.toLocaleString('en-US').replace('-', '−')}\\s₫$`);

// Opens the Dashboard and checks its numbers: the money really in the account, what is set aside, what can be used,
// and what is still to pay back and to collect
async function expectNumbers(page, { actual, saved, available, payable, receivable }) {
  await page.goto('/');
  await expect(page.getByTestId('stat-balance')).toHaveText(vnd(actual));
  await expect(page.getByTestId('stat-saved')).toHaveText(vnd(saved));
  await expect(page.getByTestId('stat-available')).toHaveText(vnd(available));
  await expect(page.getByTestId('stat-payable')).toHaveText(vnd(payable));
  await expect(page.getByTestId('stat-receivable')).toHaveText(vnd(receivable));
}

// Creates a debt on the Debts page: money borrowed from somebody ("Borrow") or lent to somebody ("Lend")
async function addDebt(page, { kind, person, amount }) {
  await page.goto('/debts');
  await page.getByRole('button', { name: kind, exact: true }).click();
  const sheet = entrySheet(page);
  await sheet.getByLabel(kind === 'Borrow' ? 'Borrowed from' : 'Lent to').fill(person);
  await amountIn(sheet).fill(String(amount));
  await save(sheet);
  await expect(page.getByText('Debt added')).toBeVisible();
}

// Pays a debt back, or collects one, from the sheet that every page has. The way there is the last of the categories.
async function payFromAnywhere(page, { kind, what, whose, debt, amount }) {
  const sheet = await openEntry(page);
  await sheet.getByRole('button', { name: kind, exact: true }).click();
  await sheet.getByRole('group', { name: 'Category' }).getByRole('button', { name: what, exact: true }).click();
  await choose(sheet, whose, debt);
  await amountIn(sheet).fill(String(amount));
  await save(sheet);
}

// The card of one debt on the Debts page, and its line once nothing is left of it
const cardOf = (page, person) => page.getByTestId('debt-card').filter({ has: page.getByRole('heading', { name: person }) });
const settledOf = (page, person) => page.getByTestId('settled-debt').filter({ hasText: person });

// A press on the name shows all about it, with what can be done
async function openHistory(page, person) {
  await cardOf(page, person).getByRole('button', { name: person, exact: true }).click();
  const history = page.getByRole('dialog', { name: `History · ${person}` });
  await expect(history).toBeVisible();
  return history;
}

test('save → borrow → repay → lend → collect → eat: every number of the Dashboard is right after each step', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(150000);
  await register(page, testInfo, 'example');

  // One account with 10,000,000 ₫, a savings goal and a budget of 2,000,000 ₫ for Food
  const [cash] = await apiCall(page, 'GET', '/wallets');
  await apiCall(page, 'PATCH', `/wallets/${cash._id}`, { initialBalance: 10000000 });
  await apiCall(page, 'POST', '/goals', { name: 'Rainy days', targetAmount: 20000000, color: '#4A9FE3' });
  const food = (await apiCall(page, 'GET', '/categories')).find((category) => category.name === 'Food');
  const month = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
  await apiCall(page, 'POST', '/budgets', { categoryId: food._id, month, amount: 2000000 });

  // 1. Save 2,000,000: the money stays in the account, but it is set aside
  await page.goto('/savings');
  await page.getByTestId('goal-card').getByRole('button', { name: 'Add', exact: true }).click();
  await amountIn(entrySheet(page)).fill('2000000');
  await save(entrySheet(page));
  await expectNumbers(page, { actual: 10000000, saved: 2000000, available: 8000000, payable: 0, receivable: 0 });

  // 2. Borrow 5,000,000
  await addDebt(page, { kind: 'Borrow', person: 'Anh Nam', amount: 5000000 });
  await expectNumbers(page, { actual: 15000000, saved: 2000000, available: 13000000, payable: 5000000, receivable: 0 });

  // 3. Repay 2,000,000 of it
  await payFromAnywhere(page, { kind: 'Expense', what: 'Pay back', whose: 'Pay back to', debt: /^Anh Nam\s*5,000,000\s₫ left$/, amount: 2000000 });
  await expectNumbers(page, { actual: 13000000, saved: 2000000, available: 11000000, payable: 3000000, receivable: 0 });

  // 4. Lend 1,000,000
  await addDebt(page, { kind: 'Lend', person: 'Chị Lan', amount: 1000000 });
  await expectNumbers(page, { actual: 12000000, saved: 2000000, available: 10000000, payable: 3000000, receivable: 1000000 });

  // 5. Collect 400,000 of it
  await payFromAnywhere(page, { kind: 'Income', what: 'Collect', whose: 'Who pays you back', debt: /^Chị Lan\s*1,000,000\s₫ left$/, amount: 400000 });
  await expectNumbers(page, { actual: 12400000, saved: 2000000, available: 10400000, payable: 3000000, receivable: 600000 });

  // 6. Eat for 200,000
  await page.goto('/transactions');
  await addEntry(page, { amount: 200000, category: 'Food' });

  // The debts are in the history with their label, but in no total: income 0, expense = 200,000 spent + 2,000,000 saved
  await expect(rowsWith(page, /Repay debt.*Debt · Cash.*−2,000,000\s₫/)).toHaveCount(1);
  await expect(rowsWith(page, /Collect debt.*Debt · Cash.*\+400,000\s₫/)).toHaveCount(1);
  await expectNumbers(page, { actual: 12200000, saved: 2000000, available: 10200000, payable: 3000000, receivable: 600000 });
  await expect(page.getByTestId('stat-income')).toHaveText(vnd(0));
  await expect(page.getByTestId('stat-expense')).toHaveText(vnd(2200000));
  await expect(page.getByTestId('stat-expense-actual')).toHaveText(vnd(200000));
  await expect(page.getByTestId('stat-expense-saving')).toHaveText(vnd(2000000));
  const budget = page.getByRole('listitem').filter({ has: page.getByRole('progressbar', { name: 'Food' }) });
  await expect(budget).toContainText(/10%.*200,000\s₫ \/ 2,000,000\s₫/);
  await expect(budget).toContainText(/1,800,000\s₫ left/);
  await expect(budget).toContainText('Under control');

  // 7. The two debt numbers say whose they are, and lead to the debts
  await expect(page.getByTestId('stat-payable').locator('xpath=ancestor::a')).toContainText('Anh Nam');
  await expect(page.getByTestId('stat-receivable').locator('xpath=ancestor::a')).toContainText('Chị Lan');
  await page.getByTestId('stat-payable').click();
  await expect(page).toHaveURL(/\/debts$/);
  await expect(cardOf(page, 'Anh Nam')).toContainText(/3,000,000\s₫/);
  await expect(cardOf(page, 'Chị Lan')).toContainText(/600,000\s₫/);
});

test('a payment is at most what is left; paying the rest settles the debt, and deleting the payment opens it again', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'settle');
  await addDebt(page, { kind: 'Borrow', person: 'Anh Nam', amount: 1000000 });
  const card = cardOf(page, 'Anh Nam');
  await expect(card).toBeVisible();

  // 1. More than what is left is refused in the sheet
  await card.getByRole('button', { name: 'Pay back: Anh Nam' }).click();
  const sheet = page.getByRole('dialog', { name: 'Pay back' });
  await amountIn(sheet).fill('1000001');
  await expect(sheet.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await expect(sheet.getByText(/^Only 1,000,000\s₫ is left with Anh Nam\. Write interest separately\.$/)).toBeVisible();

  // 2. All of it, with 50,000 of interest: the debt is settled and leaves the open ones
  await sheet.getByRole('button', { name: 'All that is left' }).click();
  await expect(amountIn(sheet)).toHaveValue('1,000,000');
  await expect(sheet.getByText('That settles it with Anh Nam.')).toBeVisible();
  await sheet.getByText('Add details').click();
  await sheet.getByLabel('Interest paid (optional)').fill('50000');
  await save(sheet);
  await expect(page.getByText('All settled with Anh Nam')).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('debts-payable')).toHaveText(vnd(0));

  // 3. Only the interest is an expense, in the Bank category
  const month = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
  const ofTheMonth = () => apiCall(page, 'GET', `/stats/summary?month=${month}`);
  // It is sent once the payment is there
  await expect.poll(async () => (await ofTheMonth()).totalExpense).toBe(50000);
  expect((await ofTheMonth()).expenseByCategory.map((category) => category.name)).toEqual(['Bank']);

  // 4. It is with the settled ones; its history has the debt and the payment. Deleting the payment opens the debt again.
  await settledOf(page, 'Anh Nam').click();
  const history = page.getByRole('dialog', { name: 'History · Anh Nam' });
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await history.getByRole('button', { name: /^Delete the payment of 1,000,000\s₫$/ }).click();
  const question = page.getByRole('dialog', { name: 'Delete this payment?' });
  await question.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(question).toBeHidden();
  await expect(page.getByText('Payment deleted')).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await history.getByRole('button', { name: 'Close' }).click();
  await expect(history).toBeHidden();
  await expect(card).toBeVisible();
  await expect(settledOf(page, 'Anh Nam')).toHaveCount(0);
  await expect(page.getByTestId('debts-payable')).toHaveText(vnd(1000000));
});

test('edit a debt, then delete it with its transactions after a question', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'delete');
  await addDebt(page, { kind: 'Lend', person: 'Chị Lan', amount: 700000 });
  const card = cardOf(page, 'Chị Lan');

  // 1. Edit: the amount changes and the wallet follows
  await (await openHistory(page, 'Chị Lan')).getByRole('button', { name: 'Edit', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit debt' });
  await edit.getByLabel('Principal').fill('800000');
  await edit.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByTestId('debts-receivable')).toHaveText(vnd(800000));
  await page.goto('/wallets');
  await expect(page.getByTestId('wallet-balance')).toHaveText(vnd(-800000));

  // 2. Cancel keeps it, Delete removes the debt and gives the money back to the wallet
  await page.goto('/debts');
  await (await openHistory(page, 'Chị Lan')).getByRole('button', { name: 'Delete', exact: true }).click();
  const question = page.getByRole('dialog', { name: 'Delete this debt?' });
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await expect(card).toBeVisible();
  await (await openHistory(page, 'Chị Lan')).getByRole('button', { name: 'Delete', exact: true }).click();
  await question.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Debt deleted')).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByText('Nobody owes you')).toBeVisible();
  await page.goto('/wallets');
  await expect(page.getByTestId('wallet-balance')).toHaveText(vnd(0));
});

test('a debt that was saved while its page was left is not offered a second time', async ({ page }, testInfo) => {
  await register(page, testInfo, 'left');

  // The API saves it, and the answer never reaches the page
  let saved;
  const isSaved = new Promise((resolve) => (saved = resolve));
  await page.route('**/api/debts', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    saved();
  });
  await page.goto('/debts');
  await page.getByRole('button', { name: 'Borrow', exact: true }).click();
  const sheet = entrySheet(page);
  await sheet.getByLabel('Borrowed from').fill('Anh Nam');
  await amountIn(sheet).fill('500000');
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await isSaved;

  await page.goto('/debts');
  await expect(cardOf(page, 'Anh Nam')).toHaveCount(1);
  await page.getByRole('button', { name: 'Borrow', exact: true }).click();
  await expect(sheet.getByLabel('Borrowed from')).toHaveValue('');
  await expect(amountIn(sheet)).toHaveValue('');
});
