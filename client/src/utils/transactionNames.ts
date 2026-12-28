// What a transaction is called on screen. Apart from transactionKinds.ts: the queue of what waits needs the kinds on every page,
// also on those that do not load these words.
import type { TFunction } from 'i18next';

type Named = { category: { name: string }; goal?: unknown };

// The name a transaction shows for its category. A savings line is in the hidden savings category: it shows the
// "Tiết kiệm" label of the app in the language on screen, whatever name the category got. t: from useTranslation().
export function categoryName(t: TFunction, transaction: Named) {
  return transaction.goal ? t('transactions.label.saving') : transaction.category.name;
}

// The title of a row: the note, else for a debt transaction its category and person ("Trả nợ · Anh Nam"), else the
// name of the category
export function transactionTitle(t: TFunction, transaction: Named & { note?: string; debt?: { person?: string } }) {
  if (transaction.note) return transaction.note;
  if (transaction.debt?.person) return `${transaction.category.name} · ${transaction.debt.person}`;
  return categoryName(t, transaction);
}
