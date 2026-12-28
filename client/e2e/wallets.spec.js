import { expect, test } from '@playwright/test';
import { apiCall, register } from './helpers/account.js';
import { chooseOption, closeFilters, openFilters } from './helpers/controls.js';
import { goTo } from './helpers/device.js';
import { amountIn, choose, lineIn, openEntry, rowsWith, save } from './helpers/entry.js';

// Wallets and transfers. Every test starts with a new account, so its numbers are its own.

async function categoryId(page, name) {
  const categories = await apiCall(page, 'GET', '/categories');
  return categories.find((category) => category.name === name)._id;
}

// The card of one wallet
const cardOf = (page, name) => page.getByTestId('wallet-card').filter({ has: page.getByRole('heading', { name, exact: true }) });

// What is behind the three dots of a card
async function openTools(page, name) {
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  const menu = page.getByRole('menu', { name: `More actions for ${name}` });
  await expect(menu).toBeVisible();
  return menu;
}
const useTool = async (page, name, tool) => (await openTools(page, name)).getByRole('menuitem', { name: tool, exact: true }).click();
const balanceOf = (page, name) => cardOf(page, name).getByTestId('wallet-balance');

async function addWallet(page, { name, initial }) {
  await page.getByRole('button', { name: 'New wallet' }).click();
  const dialog = page.getByRole('dialog', { name: 'New wallet' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Starting balance').fill(String(initial));
  await dialog.getByRole('button', { name: 'Save wallet' }).click();
  await expect(dialog).toBeHidden();
}

async function moveMoney(page, { from, to, amount, note }) {
  await page.getByRole('button', { name: 'Transfer money' }).click();
  const dialog = page.getByRole('dialog', { name: 'Transfer money' });
  await chooseOption(dialog.getByRole('combobox', { name: 'From' }), from);
  await chooseOption(dialog.getByRole('combobox', { name: 'To' }), to);
  await dialog.getByLabel('Amount').fill(String(amount));
  if (note) await dialog.getByLabel('Note').fill(note);
  await dialog.getByRole('button', { name: 'Move money' }).click();
  await expect(dialog).toBeHidden();
}

// They are asked for when somebody comes near them
const goToTransfers = (page) => page.getByRole('region', { name: 'Transfers' }).scrollIntoViewIfNeeded();

test('create a wallet → move money → the balances change, and income and expense stay the same', { tag: '@smoke' }, async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'flow');

  // Every user has Cash, and one wallet is not enough to move money
  await goTo(page, 'Wallets');
  await expect(balanceOf(page, 'Cash')).toHaveText(/^0\s₫$/);
  await expect(page.getByText('You need at least two wallets to move money.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Transfer money' })).toHaveCount(0);

  // A new wallet with money in it
  await addWallet(page, { name: 'Vietcombank', initial: 1000000 });
  await expect(page.getByText('Wallet added')).toBeVisible();
  await expect(balanceOf(page, 'Vietcombank')).toHaveText(/^1,000,000\s₫$/);
  await expect(page.getByTestId('wallets-balance')).toHaveText(/^1,000,000\s₫$/);

  // Some real income and expense, to compare with after the transfer
  const wallets = await apiCall(page, 'GET', '/wallets');
  const bank = wallets.find((wallet) => wallet.name === 'Vietcombank');
  await apiCall(page, 'POST', '/transactions', { categoryId: await categoryId(page, 'Salary'), amount: 500000, walletId: bank._id });
  await apiCall(page, 'POST', '/transactions', { categoryId: await categoryId(page, 'Food'), amount: 100000 });
  await page.reload();
  await expect(balanceOf(page, 'Vietcombank')).toHaveText(/^1,500,000\s₫$/);
  await expect(balanceOf(page, 'Cash')).toHaveText(/^−100,000\s₫$/);

  // Move money: one goes down, the other goes up, the total stays
  await moveMoney(page, { from: 'Vietcombank', to: 'Cash', amount: 300000, note: 'ATM' });
  await expect(page.getByText('Money moved')).toBeVisible();
  await expect(balanceOf(page, 'Vietcombank')).toHaveText(/^1,200,000\s₫$/);
  await expect(balanceOf(page, 'Cash')).toHaveText(/^200,000\s₫$/);
  await expect(page.getByTestId('wallets-balance')).toHaveText(/^1,400,000\s₫$/);
  await goToTransfers(page);
  await expect(page.getByText(/· ATM$/)).toBeVisible();

  // The Dashboard: the total of all the wallets, and the transfer is not income or expense
  await page.goto('/');
  await expect(page.getByTestId('stat-income')).toHaveText(/^500,000\s₫$/);
  await expect(page.getByTestId('stat-expense')).toHaveText(/^100,000\s₫$/);
  await expect(page.getByTestId('stat-net')).toHaveText(/400,000\s₫/);
  await expect(page.getByTestId('stat-balance')).toHaveText(/^1,400,000\s₫$/);

  // Deleting the transfer puts the money back
  await page.goto('/wallets');
  await goToTransfers(page);
  await page.getByRole('button', { name: 'Delete the transfer from Vietcombank to Cash' }).click();
  const question = page.getByRole('dialog', { name: 'Delete this transfer?' });
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(question).toBeHidden();
  await expect(balanceOf(page, 'Vietcombank')).toHaveText(/^1,500,000\s₫$/);
  await expect(balanceOf(page, 'Cash')).toHaveText(/^−100,000\s₫$/);
});

test('choose a wallet for an entry, also for one that is typed as a sentence, and filter the list by wallet', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'choose');
  await apiCall(page, 'POST', '/wallets', { name: 'MoMo', type: 'ewallet', color: '#7D8CE8', initialBalance: 0 });

  // Cash is chosen until another one is picked
  await page.goto('/transactions');
  const sheet = await openEntry(page);
  await amountIn(sheet).fill('70000');
  await choose(sheet, 'Category', 'Food');
  await sheet.getByLabel('Note').fill('In momo');
  await expect(sheet.getByRole('group', { name: 'Wallet' }).getByRole('button', { pressed: true })).toHaveText('Cash');
  await choose(sheet, 'Wallet', 'MoMo');
  await save(sheet);

  // The same with a sentence
  await openEntry(page);
  await lineIn(sheet).fill('coffee 35k');
  await expect(sheet.getByRole('group', { name: 'Wallet' }).getByRole('button', { pressed: true })).toHaveText('Cash');
  await save(sheet);

  await expect(rowsWith(page, 'In momo')).toHaveCount(1);
  await expect(rowsWith(page, 'coffee')).toHaveCount(1);

  // The filter keeps the wallet in the address, and F5 keeps the filter
  await choose(await openFilters(page), 'Wallet', 'MoMo');
  await closeFilters(page);
  await expect(page).toHaveURL(/wallet=/);
  await expect(rowsWith(page, 'coffee')).toHaveCount(0);
  await expect(rowsWith(page, 'In momo')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Remove the filter MoMo' })).toBeVisible();
  await expect(rowsWith(page, 'In momo')).toHaveCount(1);
  await expect(rowsWith(page, 'coffee')).toHaveCount(0);

  // The details of a transaction name its wallet
  await rowsWith(page, 'In momo').getByRole('button', { name: /^Open details/ }).click();
  await expect(page.getByRole('dialog', { name: 'In momo' })).toContainText('MoMo');
});

test('the default wallet is locked; a wallet with a history can be archived, not deleted; an empty one can be deleted', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'archive');
  const used = await apiCall(page, 'POST', '/wallets', { name: 'Used', type: 'bank', color: '#4A9FE3', initialBalance: 50000 });
  await apiCall(page, 'POST', '/wallets', { name: 'Empty', type: 'cash', color: '#22ADA3', initialBalance: 0 });
  await apiCall(page, 'POST', '/transactions', { categoryId: await categoryId(page, 'Food'), amount: 1000, walletId: used._id });

  await page.goto('/wallets');
  await expect((await openTools(page, 'Cash')).getByRole('menuitem')).toHaveText([/Edit/]);
  await page.keyboard.press('Escape');

  // A history: the dialog says why it stays, and offers to archive it instead
  await useTool(page, 'Used', 'Delete');
  const locked = page.getByRole('dialog', { name: "This wallet can't be deleted" });
  await expect(locked.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await locked.getByRole('button', { name: 'Archive wallet' }).click();
  await expect(locked).toBeHidden();
  await expect(page.getByText('Wallet archived')).toBeVisible();

  // Archived: it keeps its balance, it counts in the total, and it is no longer offered
  await expect(page.getByRole('heading', { name: 'Archived' })).toBeVisible();
  await expect(balanceOf(page, 'Used')).toHaveText(/^49,000\s₫$/);
  await expect(page.getByTestId('wallets-balance')).toHaveText(/^49,000\s₫$/);
  await page.goto('/transactions');
  const sheet = await openEntry(page);
  await expect(sheet.getByRole('group', { name: 'Wallet' }).getByRole('button')).toHaveText(['Cash', 'Empty']);
  await page.keyboard.press('Escape');

  // Bring it back
  await page.goto('/wallets');
  await useTool(page, 'Used', 'Bring back wallet');
  await expect(page.getByRole('heading', { name: 'Archived' })).toHaveCount(0);
  // Archiving asks no question
  await useTool(page, 'Used', 'Archive wallet');
  await expect(page.getByRole('heading', { name: 'Archived' })).toBeVisible();

  // Without a history it can go
  await useTool(page, 'Empty', 'Delete');
  await page.getByRole('dialog', { name: 'Delete this wallet?' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Wallet deleted')).toBeVisible();
  await expect(cardOf(page, 'Empty')).toHaveCount(0);
});

test('an expense above what is available warns first, and can still be saved', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  await register(page, testInfo, 'over');
  // 1,000,000 ₫ in Cash, 700,000 ₫ of it set aside
  const [cash] = await apiCall(page, 'GET', '/wallets');
  await apiCall(page, 'PATCH', `/wallets/${cash._id}`, { initialBalance: 1000000 });
  const goal = await apiCall(page, 'POST', '/goals', { name: 'Bike', targetAmount: 5000000, color: '#4A9FE3' });
  await apiCall(page, 'POST', `/goals/${goal._id}/contributions`, { amount: 700000, walletId: cash._id });

  await page.goto('/transactions');
  const sheet = await openEntry(page);
  const warning = sheet.getByText(/more than what is available/);
  await amountIn(sheet).fill('300000');
  await expect(warning).toHaveCount(0);
  await amountIn(sheet).fill('400000');
  await expect(warning).toHaveText(/^This is 100,000\s₫ more than what is available in Cash \(300,000\s₫\)/);

  await choose(sheet, 'Category', 'Food');
  await save(sheet);
  await page.goto('/wallets');
  await expect(balanceOf(page, 'Cash')).toHaveText(/^600,000\s₫$/);
  await expect(cardOf(page, 'Cash').getByTestId('wallet-available')).toHaveText(/^−100,000\s₫$/);
});
