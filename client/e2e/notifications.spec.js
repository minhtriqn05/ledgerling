import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { bell } from './helpers/device.js';
import { addEntry } from './helpers/entry.js';

// Adds an expense in the Food category (today, so it falls in the month the budget is in).
async function addFoodExpense(page, amount) {
  await page.goto('/transactions');
  await addEntry(page, { amount, category: 'Food' });
}

// Reloads the Transactions page and waits for its heading, not only for the bell: the bell belongs to the frame of the
// app and shows before the page itself has loaded. A page.goto right after that left a page that was still starting,
// and WebKit reported its start as another navigation, which stopped the page.goto ("interrupted by another
// navigation": CI on 19 Nov 2026, and 13 runs in 15 in a Linux container).
async function reloadTransactions(page) {
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Transactions', level: 1 })).toBeVisible();
}

// Creates a budget in the current month on the Budgets page.
async function addFoodBudget(page, amount) {
  await page.goto('/budgets');
  await page.getByRole('button', { name: 'Set a limit' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Set a limit' });
  await dialog.getByRole('button', { name: 'Food' }).click();
  await dialog.getByLabel('Limit each month').fill(String(amount));
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
}

// How many notifications the server counts as unread. Unlike the bell this is never half loaded, so a test that
// expects "nothing" cannot pass just because the answer has not arrived yet.
async function unreadOnServer(page) {
  return (await apiCall(page, 'GET', '/notifications/unread-count')).count;
}

// Presses a switch of the settings and waits until the server has the choice
async function savedWith(page, press) {
  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH' && response.ok());
  await press();
  await saved;
}

// A notification, with its text
const message = (page, words) => page.locator('main').getByRole('listitem').filter({ hasText: words });

test('budget passes 80% → the bell shows 1 → open it → mark as read; each level notifies only once', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await register(page, testInfo, 'bell');
  await expect(bell(page)).toBeVisible();

  // 1. A limit of 1,000,000 ₫ for Food. 700,000 is 70%: nothing to say yet.
  await addFoodBudget(page, 1000000);
  await addFoodExpense(page, 700000);
  await page.goto('/');
  await expect(bell(page)).toBeVisible();

  // 2. 100,000 more is exactly 80%: the bell shows 1 right after saving, without a reload
  await addFoodExpense(page, 100000);
  await expect(bell(page, 1)).toBeVisible();

  // 3. It opens the page of the notifications: the warning is there, in plain words. The user has transactions by now, so opening the
  //    list has made this week's summary too: 2 unread.
  await bell(page, 1).click();
  await expect(page.getByRole('heading', { name: 'Notifications', level: 1 })).toBeVisible();
  const fresh = page.getByRole('region', { name: 'New' });
  await expect(fresh.getByRole('listitem').filter({ hasText: 'Food has used 80% of its budget' })).toContainText(/ spent of .*Just now/);
  await expect(message(page, 'Your week in numbers')).toBeVisible();
  await expect(bell(page, 2)).toBeVisible();

  // 4. Mark them as read: the number on the bell goes away, and they are no longer new
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(bell(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark as read' })).toHaveCount(0);
  await expect(message(page, 'Food has used 80% of its budget')).toBeVisible();

  // 6. More spending below 100% does not notify again (80% was already reported)
  await addFoodExpense(page, 50000);
  expect(await unreadOnServer(page)).toBe(0);
  await reloadTransactions(page);
  await expect(bell(page)).toBeVisible();

  // 7. Passing 100% (850,000 + 200,000) notifies once, and more spending after that does not
  await addFoodExpense(page, 200000);
  await expect(bell(page, 1)).toBeVisible();
  await addFoodExpense(page, 20000);
  expect(await unreadOnServer(page)).toBe(1);
  await page.reload();
  await expect(bell(page, 1)).toBeVisible();

  // 8. Click the notification: it goes to the Budgets page of that month and is marked as read
  await bell(page, 1).click();
  await page.getByRole('button', { name: /^Over budget: Food/ }).click();
  await expect(page).toHaveURL(/\/budgets\?month=\d{4}-\d{2}$/);
  await expect(page.getByRole('heading', { name: 'Budgets', level: 1 })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Food' })).toBeVisible();
  await expect(bell(page)).toBeVisible();
  await page.reload();
  await expect(bell(page)).toBeVisible();
});

test('a switch that is off creates no notification of that kind', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await register(page, testInfo, 'switch');

  // 1. The Notifications page is empty for a new account; the switches are in Settings
  await page.goto('/notifications');
  await expect(page.getByRole('heading', { name: 'Notifications', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: "You're all caught up" })).toBeVisible();
  await page.goto('/settings/notifications');
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  const budgetSwitch = page.getByRole('switch', { name: 'Close to a limit' });
  await expect(budgetSwitch).toBeChecked();

  // 2. Turn the limits off
  await savedWith(page, () => budgetSwitch.uncheck());
  await expect(budgetSwitch).not.toBeChecked();

  // 3. Spending 90% of a budget now says nothing, even after a reload
  await addFoodBudget(page, 1000000);
  await addFoodExpense(page, 900000);
  expect(await unreadOnServer(page)).toBe(0);
  await reloadTransactions(page);
  await expect(bell(page)).toBeVisible();

  // 4. The choice is kept after a reload; turn the limits on again. The Notifications page is opened first: listing
  //    the notifications is what makes this week's summary.
  await page.goto('/notifications');
  await expect(page.getByText('Your week in numbers')).toBeVisible();
  await page.goto('/settings/notifications');
  await expect(budgetSwitch).not.toBeChecked();
  // The switch moves at once; the server has to have the choice before the next step reloads the page, because a reload cancels a
  // request that is still on its way
  await savedWith(page, () => budgetSwitch.check());
  await expect(budgetSwitch).toBeChecked();

  // 5. Now the next expense reports the level that is already passed. The bell says 2: opening the Notifications
  //    page in step 4 listed them, which made this week's summary (the user had transactions by then).
  await addFoodExpense(page, 10000);
  await expect(bell(page, 2)).toBeVisible();
  await page.goto('/notifications');
  await expect(page.getByText('Food has used 91% of its budget')).toBeVisible();
  await expect(page.getByText('Your week in numbers')).toBeVisible();
});

test('the Notifications page: pages of 10, open one, delete one, mark all as read', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await register(page, testInfo, 'page');

  // 12 savings goals that are reached right away make 12 notifications. The money for them comes from the Cash wallet.
  const [cash] = await apiCall(page, 'GET', '/wallets');
  await apiCall(page, 'PATCH', `/wallets/${cash._id}`, { initialBalance: 12000 });
  for (let n = 1; n <= 12; n += 1) {
    const goal = await apiCall(page, 'POST', '/goals', { name: `Goal ${n}`, targetAmount: 1000, color: '#4A9FE3' });
    await apiCall(page, 'POST', `/goals/${goal._id}/contributions`, { amount: 1000 });
  }

  // 1. Newest first, 10 per page
  await page.goto('/notifications');
  await expect(page.getByText('Page 1 of 2 · 12 notifications')).toBeVisible();
  await expect(message(page, /Savings goal reached: Goal \d+/)).toHaveCount(10);
  await expect(message(page, 'Savings goal reached: Goal 12')).toBeVisible();
  await expect(page.getByText('12 unread messages.')).toBeVisible();
  await expect(bell(page, 12)).toBeVisible();

  // 2. The second page has the 2 oldest
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(message(page, /Savings goal reached: Goal \d+/)).toHaveCount(2);
  await expect(message(page, /Savings goal reached: Goal 1(?!\d)/)).toBeVisible();

  // 3. Open one: it goes to its link and counts down
  await page.getByRole('button', { name: /^Savings goal reached: Goal 1 / }).click();
  await expect(page).toHaveURL(/\/savings$/);
  await expect(bell(page, 11)).toBeVisible();

  // 4. Delete one (an unread one) with the trash button
  await page.goto('/notifications');
  await page.getByRole('button', { name: 'Delete notification: Savings goal reached: Goal 12' }).click();
  await expect(page.getByText('Notification deleted')).toBeVisible();
  await expect(page.getByText('Page 1 of 2 · 11 notifications')).toBeVisible();
  await expect(bell(page, 10)).toBeVisible();

  // 5. Mark all as read, also those of the other page: nothing is new any more
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(page.getByText('All notifications marked as read')).toBeVisible();
  await expect(bell(page)).toBeVisible();
  await expect(page.getByText('All read.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'New' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2 · 11 notifications')).toBeVisible();
  await expect(page.getByRole('region', { name: 'New' })).toHaveCount(0);
});
