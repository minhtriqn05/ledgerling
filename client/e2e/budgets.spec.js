import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { goTo } from './helpers/device.js';
import { addEntry } from './helpers/entry.js';

// Adds an expense in the Food category (today, so it falls in the month the pages open on).
async function addFoodExpense(page, amount) {
  await page.goto('/transactions');
  await addEntry(page, { amount, category: 'Food' });
}

// Creates a budget in the month on screen on the Budgets page.
async function addBudget(page, categoryName, amount) {
  await page.getByRole('button', { name: 'Set a limit' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Set a limit' });
  await dialog.getByRole('button', { name: categoryName }).click();
  await dialog.getByLabel('Limit each month').fill(String(amount));
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
}

// The row of a budget on the Budgets page: a press changes its limit
const budgetOf = (page, categoryName) => page.getByTestId('budget-row').filter({ has: page.getByRole('progressbar', { name: categoryName }) });

// A gradient with the real color of a design token (tokens.css), as the browser computes it: "rgb(37, 163, 122)".
// The bar must use exactly these, so the test never hardcodes a color.
async function tokenColor(page, token) {
  const inBrowser = await page.evaluate((name) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${name})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
  return new RegExp(inBrowser.replace(/[()]/g, '\\$&'));
}

// The budget of one category among the budgets of the Dashboard
function alertOf(page, categoryName) {
  return page.getByRole('listitem').filter({ has: page.getByRole('progressbar', { name: categoryName }) });
}

// The progress bar and its colored fill for one category on the Budgets page
function progressOf(page, categoryName) {
  const track = page.getByRole('progressbar', { name: categoryName });
  return { track, fill: track.locator('span') };
}

test('set a limit → spend past 80% and 100% → the bar and the Dashboard card change', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await register(page, testInfo, 'limit');

  const green = await tokenColor(page, '--chart-highlight-from');
  const yellow = await tokenColor(page, '--color-warning');
  const red = await tokenColor(page, '--color-expense');

  // 1. An empty Budgets page, opened from the menu
  await goTo(page, 'Budgets');
  await expect(page.getByRole('heading', { name: /^No budgets in / })).toBeVisible();

  // 2. Only expense categories can get a budget
  await page.getByRole('button', { name: 'Set a limit' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Set a limit' });
  await expect(dialog.getByRole('button', { name: 'Food' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Salary' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  // 3. A limit of 1,000,000 ₫ for Food, nothing spent yet: green bar
  await addBudget(page, 'Food', 1000000);
  await expect(page.getByText('Budget added')).toBeVisible();
  let { track, fill } = progressOf(page, 'Food');
  await expect(track).toHaveAttribute('aria-valuetext', '0% used');
  await expect(page.getByText(/^1,000,000\s₫ left$/)).toBeVisible();
  await expect(fill).toHaveCSS('background-image', green);

  // 4. 70% used: still green. The Dashboard shows the details of a budget that is fine too.
  await addFoodExpense(page, 700000);
  await page.goto('/budgets');
  ({ track, fill } = progressOf(page, 'Food'));
  await expect(track).toHaveAttribute('aria-valuetext', '70% used');
  await expect(fill).toHaveCSS('background-image', green);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Budgets' })).toBeVisible();
  await expect(alertOf(page, 'Food')).toContainText('Under control');
  await expect(alertOf(page, 'Food')).toContainText(/70%.*700,000\s₫ \/ 1,000,000\s₫/);
  await expect(alertOf(page, 'Food')).toContainText(/300,000\s₫ left/);

  // 5. Exactly 80% (700,000 + 100,000 of 1,000,000): the bar turns yellow and the Dashboard warns
  await addFoodExpense(page, 100000);
  await page.goto('/budgets');
  ({ track, fill } = progressOf(page, 'Food'));
  await expect(track).toHaveAttribute('aria-valuetext', '80% used');
  await expect(fill).toHaveCSS('background-image', yellow);
  await expect(page.getByText(/^200,000\s₫ left$/)).toBeVisible();

  await page.goto('/');
  await expect(alertOf(page, 'Food')).toContainText('Close to the limit');
  await expect(alertOf(page, 'Food')).toContainText(/80%.*800,000\s₫ \/ 1,000,000\s₫/);
  await expect(alertOf(page, 'Food')).toContainText(/200,000\s₫ left/);

  // 6. Exactly 100%: the limit is reached, not passed, so the bar is still yellow
  await addFoodExpense(page, 200000);
  await page.goto('/budgets');
  ({ track, fill } = progressOf(page, 'Food'));
  await expect(track).toHaveAttribute('aria-valuetext', '100% used');
  await expect(fill).toHaveCSS('background-image', yellow);

  await page.goto('/');
  await expect(alertOf(page, 'Food')).toContainText('Close to the limit');
  await expect(alertOf(page, 'Food')).toContainText(/100%.*1,000,000\s₫ \/ 1,000,000\s₫\s*0\s₫ left/);

  // 7. Past the limit: the bar turns red, and both pages say by how much
  await addFoodExpense(page, 50000);
  await page.goto('/budgets');
  await expect(page.getByText(/^Over by 50,000\s₫$/)).toBeVisible();
  ({ track, fill } = progressOf(page, 'Food'));
  await expect(track).toHaveAttribute('aria-valuetext', '105% used');
  await expect(fill).toHaveCSS('background-image', red);

  await page.goto('/');
  await expect(alertOf(page, 'Food')).toContainText('Over budget');
  await expect(alertOf(page, 'Food')).toContainText(/105%.*Over by 50,000\s₫/);

  // 8. "Set limits" goes to the Budgets page
  await page.getByRole('button', { name: 'Set limits' }).click();
  await expect(page).toHaveURL(/\/budgets$/);
});

test('Dashboard invites a new user to create a budget', async ({ page }, testInfo) => {
  await register(page, testInfo, 'invite');
  // The Dashboard needs a transaction before it shows its cards
  await addFoodExpense(page, 50000);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Budgets' })).toBeVisible();
  await expect(page.getByText(/^No budgets in .* yet/)).toBeVisible();
  await page.getByRole('button', { name: 'Create a budget' }).click();
  await expect(page).toHaveURL(/\/budgets$/);
});

test('copy from last month → edit → delete with confirmation', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'copy');
  await page.goto('/budgets');

  // 1. Two budgets in the current month
  await addBudget(page, 'Food', 500000);
  await addBudget(page, 'Health', 300000);
  await expect(page.getByRole('progressbar')).toHaveCount(2);

  // 2. Next month is empty: copy last month's budgets into it
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('heading', { name: /^No budgets in / })).toBeVisible();
  await page.getByRole('button', { name: 'Copy from last month' }).click();
  await expect(page.getByText('2 budgets copied')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(2);
  await expect(page.getByText(/^500,000\s₫ left$/)).toBeVisible();

  // 3. Edit Food: the category is fixed, only the limit changes
  await budgetOf(page, 'Food').getByRole('button').click();
  const editDialog = page.getByRole('dialog', { name: 'Change the limit' });
  await editDialog.getByLabel('Limit each month').fill('800000');
  await editDialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(editDialog).toBeHidden();
  await expect(page.getByText('Budget updated')).toBeVisible();
  await expect(page.getByText(/^800,000\s₫ left$/)).toBeVisible();

  // 4. The dialog only offers expense categories that have no budget in this month yet
  await page.getByRole('button', { name: 'Set a limit' }).first().click();
  const addDialog = page.getByRole('dialog', { name: 'Set a limit' });
  await expect(addDialog.getByRole('button', { name: 'Clothing' })).toBeVisible();
  await expect(addDialog.getByRole('button', { name: 'Food' })).toHaveCount(0);
  await expect(addDialog.getByRole('button', { name: 'Health' })).toHaveCount(0);
  await addDialog.getByRole('button', { name: 'Close' }).click();
  await expect(addDialog).toBeHidden();

  // 5. Taking the limit away asks first: Cancel keeps it, Delete removes it
  await budgetOf(page, 'Food').getByRole('button').click();
  await editDialog.getByRole('button', { name: 'Remove the limit' }).click();
  const question = page.getByRole('dialog', { name: 'Delete this budget?' });
  await expect(question.getByText('Food', { exact: true })).toBeVisible();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await expect(page.getByRole('progressbar', { name: 'Food' })).toBeVisible();

  await budgetOf(page, 'Food').getByRole('button').click();
  await editDialog.getByRole('button', { name: 'Remove the limit' }).click();
  await question.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Budget deleted')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Food' })).toHaveCount(0);
  await expect(page.getByRole('progressbar', { name: 'Health' })).toBeVisible();

  // 6. Last month still has its own two budgets
  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.getByRole('progressbar')).toHaveCount(2);
});
