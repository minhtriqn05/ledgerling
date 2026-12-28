import { expect } from '@playwright/test';
import { isPhone } from './device.js';

// The one sheet where money is written down (components/Entry), and the rows of transactions it ends up in.

// Its title follows what is written down: "New entry", "Pay back", "Edit this entry"
export const entrySheet = (page) => page.getByRole('dialog').filter({ has: page.locator('form[data-kind]') });
export const amountIn = (sheet) => sheet.getByRole('textbox', { name: 'Amount' });
export const lineIn = (sheet) => sheet.getByLabel('Type a whole sentence');

export async function openEntry(page) {
  await page.getByRole('button', { name: 'New entry', exact: true }).filter({ visible: true }).click();
  await expect(entrySheet(page)).toBeVisible();
  return entrySheet(page);
}

// Presses a chip in one of the rows of the sheet: "Category", "Wallet", "Date", "Pay back to" ...
export async function choose(sheet, group, name) {
  const chip = sheet.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: typeof name === 'string' });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
}

export async function save(sheet) {
  await sheet.getByRole('button', { name: /^Save/ }).click();
  await expect(sheet).toBeHidden();
}

// Writes an expense or an income down from the page that is open
export async function addEntry(page, { kind = 'Expense', amount, category, note, wallet }) {
  const sheet = await openEntry(page);
  if (kind !== 'Expense') await sheet.getByRole('button', { name: kind, exact: true }).click();
  await amountIn(sheet).fill(String(amount));
  if (category) await choose(sheet, 'Category', category);
  if (wallet) await choose(sheet, 'Wallet', wallet);
  if (note) await sheet.getByLabel('Note').fill(note);
  await save(sheet);
}

// Writes it down with one sentence, like "Coffee 35k". The category is read from the words.
export async function addQuickly(page, line) {
  const sheet = await openEntry(page);
  await lineIn(sheet).fill(line);
  await save(sheet);
}

// The transactions on screen with these words in them, on the Transactions page or in a short list
export const rowsWith = (page, words) =>
  page.getByTestId('transaction-row').or(page.getByTestId('transaction-line')).filter({ hasText: words }).filter({ visible: true });

// The three dots of a row, and what they offer. They wait for a mouse.
async function fromRowMenu(page, name, action, press) {
  await page.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
  await press(page.getByRole('menu').getByRole('menuitem', { name: action, exact: true }));
}

// Deletes one row with what a finger or a mouse has for it: its details, or the menu behind its three dots.
// press: how the button is pressed, once if nothing is said.
export async function deleteRow(page, testInfo, name, press = (button) => button.click()) {
  if (!isPhone(testInfo)) return fromRowMenu(page, name, 'Delete', press);
  await rowsWith(page, name).getByRole('button', { name: /^Open details/ }).click();
  return press(page.getByRole('dialog', { name }).getByRole('button', { name: 'Delete', exact: true }));
}
