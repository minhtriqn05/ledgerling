import { expect } from '@playwright/test';

// Adds a transaction with one line of Quick add, like "Coffee 35k". The category is read from the words of the line.
export async function addQuickly(page, line) {
  await page.getByRole('button', { name: 'Quick add', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Quick add' });
  await dialog.getByLabel('Quick text').fill(line);
  await dialog.getByRole('button', { name: 'Save transaction' }).click();
  await expect(dialog).toBeHidden();
}

// The rows of the open list with these words in them. A phone draws the same row in another shape, so only what is seen counts.
export const rowsWith = (page, words) => page.locator('main li').filter({ hasText: words }).filter({ visible: true });
