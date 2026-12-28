import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { dateField, pickDate } from './helpers/controls.js';
import { goTo } from './helpers/device.js';
import { addEntry, amountIn } from './helpers/entry.js';

// Playwright runs in Node, and the app's date helpers now need the browser (they follow the chosen language).
// So the few this test needs are written here: dates as the app shows them in English, in Vietnam time.
const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const formatDay = (date) => {
  const isThisYear = date.slice(0, 4) === currentMonth().slice(0, 4);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: isThisYear ? undefined : 'numeric', timeZone: TIME_ZONE }).format(new Date(date));
};
const currentMonth = () =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TIME_ZONE }).format(new Date()).slice(0, 7);
const fromDateInput = (day) => `${day}T12:00:00+07:00`;
function shiftMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7);
}

// The rows that say that a rule wrote them. The sign is a picture; the word is for screen readers.
const recurringRows = (page) => page.getByTestId('transaction-row').filter({ has: page.getByText('Recurring', { exact: true }) });
const ruleOf = (page, name) => page.getByTestId('rule-row').filter({ hasText: name });

async function openNewRule(page) {
  await page.getByRole('button', { name: 'New one' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New one' });
  await expect(dialog).toBeVisible();
  return dialog;
}
const saveRule = async (dialog) => {
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
};

test('create a rule that started last month → its transactions appear with the sign of a rule', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'rule');

  // The 1st of last month, so two runs are always due: the 1st of last month and the 1st of this month
  const thisMonth = currentMonth();
  const lastMonth = shiftMonth(thisMonth, -1);
  const nextRun = formatDay(fromDateInput(`${shiftMonth(thisMonth, 1)}-01`));

  // 1. An empty page, opened from the menu
  await goTo(page, 'Recurring');
  await expect(page.getByRole('heading', { name: 'No recurring rules yet' })).toBeVisible();

  // 2. Add the rule
  const dialog = await openNewRule(page);
  await amountIn(dialog).fill('3500000');
  await dialog.getByRole('button', { name: 'Home' }).click();
  await pickDate(dialog, 'Start date', `${lastMonth}-01`);
  await dialog.getByLabel('Note').fill('Rent');
  await saveRule(dialog);
  await expect(page.getByText('Rule added')).toBeVisible();

  // 3. The list shows it; both due runs are done, so the next run is the 1st of next month
  const row = ruleOf(page, 'Rent');
  await expect(row).toContainText(`Every month · next ${nextRun}`);
  await expect(row).toContainText(/−3,500,000\s₫/);
  await expect(row.getByRole('switch', { name: 'Write Rent by itself' })).toBeChecked();

  // 4. This month has one transaction with the sign
  await page.goto('/transactions');
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  await expect(recurringRows(page)).toHaveCount(1);

  // 5. So has last month. Loading the page again creates no duplicate.
  await page.goto(`/transactions?month=${lastMonth}`);
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();
  await expect(recurringRows(page)).toHaveCount(1);
  await page.reload();
  await expect(page.getByText('1 transaction', { exact: true })).toBeVisible();

  // 6. A transaction added by hand has no sign
  await page.goto('/transactions');
  await addEntry(page, { amount: 50000, category: 'Food' });
  await expect(page.getByText('2 transactions', { exact: true })).toBeVisible();
  await expect(recurringRows(page)).toHaveCount(1);
});

test('turn a rule off and on, edit it, then delete it and keep its transactions', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'manage');
  const lastMonth = shiftMonth(currentMonth(), -1);

  await page.goto('/recurring');
  const addDialog = await openNewRule(page);

  // The form explains itself when something is missing
  await addDialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(addDialog.getByText('Please enter an amount greater than 0.')).toBeVisible();

  await amountIn(addDialog).fill('200000');
  await addDialog.getByRole('button', { name: 'Income' }).click();
  await addDialog.getByRole('button', { name: 'Salary' }).click();
  await pickDate(addDialog, 'Start date', `${lastMonth}-01`);
  await addDialog.getByLabel('Note').fill('Side job');
  await saveRule(addDialog);

  // 1. Off and on again
  const toggle = page.getByRole('switch', { name: 'Write Side job by itself' });
  await toggle.click();
  await expect(page.getByText('Rule turned off')).toBeVisible();
  await expect(toggle).not.toBeChecked();
  await expect(ruleOf(page, 'Side job')).toContainText('paused');
  await toggle.click();
  await expect(page.getByText('Rule turned on')).toBeVisible();
  await expect(toggle).toBeChecked();

  // 2. Edit: the form starts from the rule
  await ruleOf(page, 'Side job').getByRole('button', { name: 'Side job', exact: true }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit it' });
  await expect(dateField(editDialog, 'Start date')).toHaveAttribute('data-value', `${lastMonth}-01`);
  await editDialog.getByLabel('Note').fill('Freelance');
  await editDialog.getByRole('button', { name: 'Weekly' }).click();
  await saveRule(editDialog);
  await expect(page.getByText('Rule updated')).toBeVisible();
  const row = ruleOf(page, 'Freelance');
  await expect(row).toContainText('Every week');

  // 3. Delete asks first and says what happens to the transactions: Cancel keeps it, Delete removes it
  await row.getByRole('button', { name: 'Freelance', exact: true }).click();
  await editDialog.getByRole('button', { name: 'Delete', exact: true }).click();
  const deleteDialog = page.getByRole('dialog', { name: 'Delete this rule?' });
  await expect(deleteDialog.getByText('Transactions already created will be kept')).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Freelance', exact: true }).click();
  await editDialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await deleteDialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Rule deleted')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No recurring rules yet' })).toBeVisible();

  // 4. The transactions it created are still there
  await page.goto(`/transactions?month=${lastMonth}`);
  await expect(recurringRows(page).first()).toBeVisible();
});

test('a category with a rule cannot be deleted', async ({ page }, testInfo) => {
  await register(page, testInfo, 'category');

  // A rule that starts next year creates no transactions, so only the rule blocks the delete
  await page.goto('/recurring');
  const dialog = await openNewRule(page);
  await amountIn(dialog).fill('100000');
  await dialog.getByRole('button', { name: 'Clothing' }).click();
  await pickDate(dialog, 'Start date', `${Number(currentMonth().slice(0, 4)) + 1}-01-15`);
  await saveRule(dialog);

  await page.goto('/categories');
  await page.getByRole('button', { name: 'Clothing', exact: true }).click();
  await page.getByRole('dialog', { name: 'Edit category' }).getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog', { name: 'Delete this category?' }).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText(/^This category still has recurring rules, so it can't be deleted yet\./)).toBeVisible();
});
