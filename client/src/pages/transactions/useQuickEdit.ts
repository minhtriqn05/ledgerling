import { updateTransaction } from '../../api/transactions.ts';
import type { Category, Transaction } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { savedTransaction } from '../../data/transactions.ts';
import { useSave } from '../../hooks/useSave.ts';
import { isSavingLine } from '../../utils/transactionKinds.ts';

export type QuickField = 'note' | 'amount' | 'category';

// What can be changed in the row itself. A savings line belongs to its goal. The amount and the category of a debt payment
// depend on what is left of the debt: that takes the form.
export function quickFieldsOf(transaction: Transaction): QuickField[] {
  if (isSavingLine(transaction)) return [];
  return transaction.type === 'debt' ? ['note'] : ['note', 'amount', 'category'];
}

export type QuickEdit = (transaction: Transaction, changes: { note?: string; amount?: number; category?: Category }) => void;

// Saves one value that was changed in the row: it shows at once, and what was there comes back when the API refuses it
export function useQuickEdit(): QuickEdit {
  const { save } = useSave<Transaction>(() => {});

  return function quickEdit(transaction, changes) {
    const { category, ...values } = changes;
    const body = { ...values, ...(category && { categoryId: category._id }), version: seenVersion(transaction) };
    const { send, show } = savedTransaction({ ...transaction, ...changes }, () => updateTransaction(transaction._id, body));
    save(send, show);
  };
}
