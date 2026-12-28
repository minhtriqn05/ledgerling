import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { API_URL } from './helpers/servers.js';

// Categories: create one, rename it, see that a category with transactions cannot be deleted, then delete one.

// A category is a tile: a press opens it, and the sheet can delete it, after a question
const card = (page, name) => page.getByTestId('category-tile').filter({ has: page.locator('b').getByText(name, { exact: true }) });
const sheet = (page, title) => page.getByRole('dialog', { name: title, exact: true });
const question = (page) => page.getByRole('dialog', { name: 'Delete this category?' });
const add = (page, type) => page.getByRole('button', { name: `New ${type} category` }).click();

async function rename(page, from, to) {
  await card(page, from).click();
  const dialog = sheet(page, 'Edit category');
  await dialog.getByLabel('Name', { exact: true }).fill(to);
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Category updated')).toBeVisible();
  await expect(dialog).toBeHidden();
}

async function deleteCategory(page, name) {
  await card(page, name).click();
  await sheet(page, 'Edit category').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(question(page).getByText(name, { exact: true })).toBeVisible();
  await question(page).getByRole('button', { name: 'Delete', exact: true }).click();
}

test('create, rename and delete a category; one with transactions cannot be deleted', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'categories');
  await page.goto('/categories');
  await expect(page.getByRole('heading', { name: 'Categories', level: 1 })).toBeVisible();
  // The default categories of a new account
  await expect(card(page, 'Food')).toBeVisible();

  // 1. Create "Pets" (expense)
  await add(page, 'expense');
  await sheet(page, 'New expense category').getByLabel('Name', { exact: true }).fill('Pets');
  await sheet(page, 'New expense category').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Category added')).toBeVisible();
  await expect(card(page, 'Pets')).toBeVisible();

  // 2. Rename it
  await rename(page, 'Pets', 'Pet care');
  await expect(card(page, 'Pet care')).toBeVisible();
  await expect(card(page, 'Pets')).toHaveCount(0);

  // 3. Food gets a transaction (through the API, the Transactions page has its own tests), so it cannot be deleted
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const headers = { Authorization: `Bearer ${token}` };
  const categories = await (await page.request.get(`${API_URL}/categories`, { headers })).json();
  const food = categories.data.find((category) => category.name === 'Food');
  const created = await page.request.post(`${API_URL}/transactions`, { headers, data: { categoryId: food._id, amount: 45000 } });
  expect(created.status()).toBe(201);

  await page.reload();
  await deleteCategory(page, 'Food');
  await expect(page.getByText(/^This category still has transactions, so it can't be deleted yet\./)).toBeVisible();
  await question(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(question(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card(page, 'Food')).toBeVisible();

  // 4. "Pet care" has none: it goes
  await deleteCategory(page, 'Pet care');
  await expect(page.getByText('Category deleted')).toBeVisible();
  await expect(card(page, 'Pet care')).toHaveCount(0);
});

test('the debt group: a default one can be renamed but not deleted, and a new one works like one of them', async ({ page }, testInfo) => {
  await register(page, testInfo, 'categories');
  await page.goto('/categories');
  for (const name of ['Lend', 'Borrow', 'Collect debt', 'Repay debt']) await expect(card(page, name)).toBeVisible();

  // 1. The debts need these four: they cannot be deleted, but the name can change
  await card(page, 'Lend').click();
  const lend = sheet(page, 'Edit category');
  await expect(lend.getByText('The debt rules need this one, so it can only be renamed.')).toBeVisible();
  await expect(lend.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await lend.getByRole('button', { name: 'Close' }).click();
  await expect(lend).toBeHidden();
  await rename(page, 'Lend', 'Money I lent');
  await expect(card(page, 'Money I lent')).toBeVisible();

  // 2. A new debt category works like one of the four, and its tile says which one
  await add(page, 'debt');
  const form = sheet(page, 'New debt category');
  await form.getByLabel('Name', { exact: true }).fill('Repay the bank');
  await form.getByRole('button', { name: 'Repay debt', exact: true }).click();
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Category added')).toBeVisible();
  await expect(card(page, 'Repay the bank')).toContainText('Like Repay debt');

  // 3. The user's own one can be deleted
  await deleteCategory(page, 'Repay the bank');
  await expect(page.getByText('Category deleted')).toBeVisible();
  await expect(card(page, 'Repay the bank')).toHaveCount(0);
});
