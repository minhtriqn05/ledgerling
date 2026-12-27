import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { chooseOption } from './helpers/controls.js';

// Debts: money that is borrowed and lent, paid back in the transaction form and on the Debts page. The first test plays
// the worked example of the requirements: one account that starts with 10,000,000 ₫, together with savings and a budget.

// "1,000,000 ₫" and nothing else (the space before ₫ is a non-breaking one)
const vnd = (amount) => new RegExp(`^${amount.toLocaleString('en-US').replace('-', '−')}\\s₫$`);

// Opens the Dashboard and checks its numbers: the money really in the account, what is set aside, what can be used,
// and what is still to pay back and to collect
async function expectNumbers(page, { actual, saved, available, payable, receivable }) {
  await page.goto('/');
  await expect(page.getByTestId('stat-actual')).toHaveText(vnd(actual));
  await expect(page.getByTestId('stat-saved')).toHaveText(vnd(saved));
  await expect(page.getByTestId('stat-available')).toHaveText(vnd(available));
  await expect(page.getByTestId('stat-payable')).toHaveText(vnd(payable));
  await expect(page.getByTestId('stat-receivable')).toHaveText(vnd(receivable));
}

// Creates a debt on the Debts page: money borrowed from somebody ("Borrow") or lent to somebody ("Lend")
async function addDebt(page, { kind, person, amount }) {
  await page.goto('/debts');
  await page.getByRole('button', { name: kind === 'borrow' ? 'Borrow' : 'Lend', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: kind === 'borrow' ? 'Borrow money' : 'Lend money' });
  await dialog.getByLabel(kind === 'borrow' ? 'Lender' : 'Borrower').fill(person);
  await dialog.getByLabel('Principal').fill(String(amount));
  await dialog.getByRole('button', { name: 'Save debt' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Debt added')).toBeVisible();
}

// Pays a debt back in the transaction form: Expense › Repay debt, or Income › Collect debt. The list of debts shows who
// it is and what is left.
async function payInForm(page, { type, category, label, debt, amount }) {
  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Add transaction' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add transaction' });
  await dialog.getByRole('button', { name: type, exact: true }).click();
  await dialog.getByLabel('Amount').fill(String(amount));
  await dialog.getByRole('button', { name: category }).click();
  await chooseOption(dialog.getByLabel(label), debt);
  await dialog.getByRole('button', { name: 'Save transaction' }).click();
  await expect(dialog).toBeHidden();
}

// The rows of the transaction list that are on screen: the table on a desktop, the list on a phone
const rows = (page) => page.locator('table tbody tr, main ul > li').filter({ visible: true });

// The card of one debt on the Debts page
const cardOf = (page, person) => page.locator('main').getByRole('listitem').filter({ has: page.getByRole('heading', { name: person }) });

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
  await page.getByRole('button', { name: 'Add money', exact: true }).click();
  const saving = page.getByRole('dialog', { name: 'Add money' });
  await saving.getByLabel('Amount').fill('2000000');
  await saving.getByRole('button', { name: 'Add to savings' }).click();
  await expect(saving).toBeHidden();
  await expectNumbers(page, { actual: 10000000, saved: 2000000, available: 8000000, payable: 0, receivable: 0 });

  // 2. Borrow 5,000,000
  await addDebt(page, { kind: 'borrow', person: 'Anh Nam', amount: 5000000 });
  await expectNumbers(page, { actual: 15000000, saved: 2000000, available: 13000000, payable: 5000000, receivable: 0 });

  // 3. Repay 2,000,000 of it, as an expense
  await payInForm(page, { type: 'Expense', category: 'Repay debt', label: 'Debt to pay back', debt: /^Anh Nam · 5,000,000\s₫ left$/, amount: 2000000 });
  await expectNumbers(page, { actual: 13000000, saved: 2000000, available: 11000000, payable: 3000000, receivable: 0 });

  // 4. Lend 1,000,000
  await addDebt(page, { kind: 'lend', person: 'Chị Lan', amount: 1000000 });
  await expectNumbers(page, { actual: 12000000, saved: 2000000, available: 10000000, payable: 3000000, receivable: 1000000 });

  // 5. Collect 400,000 of it, as an income
  await payInForm(page, { type: 'Income', category: 'Collect debt', label: 'Loan to collect', debt: /^Chị Lan · 1,000,000\s₫ left$/, amount: 400000 });
  await expectNumbers(page, { actual: 12400000, saved: 2000000, available: 10400000, payable: 3000000, receivable: 600000 });

  // 6. Eat for 200,000
  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Add transaction' }).first().click();
  const lunch = page.getByRole('dialog', { name: 'Add transaction' });
  await lunch.getByLabel('Amount').fill('200000');
  await lunch.getByRole('button', { name: 'Food' }).click();
  await lunch.getByRole('button', { name: 'Save transaction' }).click();
  await expect(lunch).toBeHidden();

  // The debts are in the history with their label, but in no total: income 0, expense = 200,000 spent + 2,000,000 saved
  await expect(rows(page).filter({ hasText: 'Repay debt' }).getByText('Debt', { exact: true })).toBeVisible();
  await expect(rows(page).filter({ hasText: 'Collect debt' }).getByText('Debt', { exact: true })).toBeVisible();
  await expectNumbers(page, { actual: 12200000, saved: 2000000, available: 10200000, payable: 3000000, receivable: 600000 });
  await expect(page.getByTestId('stat-income')).toHaveText(vnd(0));
  await expect(page.getByTestId('stat-expense')).toHaveText(vnd(2200000));
  await expect(page.getByTestId('stat-expense-actual')).toHaveText(vnd(200000));
  await expect(page.getByTestId('stat-expense-saving')).toHaveText(vnd(2000000));
  const budget = page.getByRole('listitem').filter({ has: page.getByRole('progressbar', { name: 'Food' }) });
  await expect(budget).toContainText(/200,000\s₫ \/ 2,000,000\s₫ \(10%\)/);
  await expect(budget).toContainText(/1,800,000\s₫ left/);
  await expect(budget).toContainText('Under control');

  // 7. The two debt numbers open the list of each debt
  await page.getByRole('button', { name: /^Still to pay/ }).click();
  const payable = page.getByRole('dialog', { name: 'Still to pay' });
  await expect(payable.getByRole('listitem')).toHaveCount(1);
  await expect(payable.getByRole('listitem')).toContainText(/Anh Nam.*3,000,000\s₫/);
  await page.keyboard.press('Escape');
  await expect(payable).toBeHidden();
  await page.getByRole('button', { name: /^Still to collect/ }).click();
  await expect(page.getByRole('dialog', { name: 'Still to collect' }).getByRole('listitem')).toContainText(/Chị Lan.*600,000\s₫/);
});

test('a payment is at most what is left; paying the rest settles the debt, and deleting the payment opens it again', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'settle');
  await addDebt(page, { kind: 'borrow', person: 'Anh Nam', amount: 1000000 });
  const card = cardOf(page, 'Anh Nam');
  await expect(card.getByText('Open', { exact: true })).toBeVisible();

  // 1. More than what is left is refused in the dialog
  await card.getByRole('button', { name: 'Pay back', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Pay back Anh Nam' });
  await dialog.getByLabel('Amount paid back').fill('1000001');
  await dialog.getByRole('button', { name: 'Pay back', exact: true }).click();
  await expect(dialog.getByText(/^The amount is more than what is left \(1,000,000\s₫\)\.$/)).toBeVisible();

  // 2. All of it, with 50,000 of interest: the debt is settled and leaves the open ones
  await dialog.getByRole('button', { name: /^All of it/ }).click();
  await expect(dialog.getByLabel('Amount paid back')).toHaveValue('1,000,000');
  await dialog.getByLabel('Interest paid (optional)').fill('50000');
  await dialog.getByRole('button', { name: 'Pay back', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Payment saved')).toBeVisible();
  await expect(page.getByText('No open debts: everything is paid back.')).toBeVisible();
  await expect(page.getByTestId('debts-payable')).toHaveText(vnd(0));

  // 3. Only the interest is an expense, in the Bank category
  const month = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
  const summary = await apiCall(page, 'GET', `/stats/summary?month=${month}`);
  expect(summary.totalExpense).toBe(50000);
  expect(summary.expenseByCategory.map((category) => category.name)).toEqual(['Bank']);

  // 4. It is with the settled ones; its history has the debt and the payment. Deleting the payment opens the debt again.
  await page.getByRole('button', { name: /^Settled ·/ }).click();
  await expect(card.getByText('Settled', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Pay back', exact: true })).toHaveCount(0);
  await card.getByRole('button', { name: 'History of Anh Nam' }).click();
  const history = page.getByRole('dialog', { name: 'History · Anh Nam' });
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await history.getByRole('button', { name: /^Delete the payment of 1,000,000\s₫$/ }).click();
  const question = page.getByRole('dialog', { name: 'Delete this payment?' });
  await question.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(question).toBeHidden();
  await expect(page.getByText('Payment deleted')).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await history.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(history).toBeHidden();
  await page.getByRole('button', { name: /^Open ·/ }).click();
  await expect(card.getByText('Open', { exact: true })).toBeVisible();
  await expect(page.getByTestId('debts-payable')).toHaveText(vnd(1000000));
});

test('edit a debt, then delete it with its transactions after a question', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'delete');
  await addDebt(page, { kind: 'lend', person: 'Chị Lan', amount: 700000 });
  const card = cardOf(page, 'Chị Lan');

  // 1. Edit: the kind stays, the amount changes and the wallet follows
  await card.getByRole('button', { name: 'Edit Chị Lan' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit debt' });
  await expect(edit.getByText("The kind of a debt can't be changed.")).toBeVisible();
  await edit.getByLabel('Principal').fill('800000');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByTestId('debts-receivable')).toHaveText(vnd(800000));
  await page.goto('/wallets');
  await expect(page.getByTestId('wallet-balance')).toHaveText(vnd(-800000));

  // 2. Cancel keeps it, Delete removes the debt and gives the money back to the wallet
  await page.goto('/debts');
  await card.getByRole('button', { name: 'Delete Chị Lan' }).click();
  const question = page.getByRole('dialog', { name: 'Delete this debt?' });
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Delete Chị Lan' }).click();
  await question.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Debt deleted')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No debts yet' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Borrow', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Borrow money' });
  await dialog.getByLabel('Lender').fill('Anh Nam');
  await dialog.getByLabel('Principal').fill('500000');
  await dialog.getByRole('button', { name: 'Save debt' }).click();
  await isSaved;

  await page.goto('/debts');
  await expect(cardOf(page, 'Anh Nam')).toHaveCount(1);
  await page.getByRole('button', { name: 'Borrow', exact: true }).first().click();
  await expect(dialog.getByLabel('Lender')).toHaveValue('');
  await expect(dialog.getByLabel('Principal')).toHaveValue('');
});
