import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import AmountInput from '../../components/Form/AmountInput.tsx';
import InlineEdit from './InlineEdit.tsx';
import { amountTone, formatTransactionAmount } from '../../utils/transactionKinds.ts';
import lineStyles from '../../components/TransactionLine/TransactionLine.module.css';
import type { RowActions } from './rowActions.ts';
import { quickFieldsOf } from './useQuickEdit.ts';
import styles from './TransactionRow.module.css';

interface FieldProps extends Pick<RowActions, 'onQuickField' | 'onQuickEdit'> {
  transaction: Transaction;
  title: string;
  editing: boolean;
}

// The note of a row: a button that does what a press on the row does, or the box that changes it
export function RowNote({ transaction, title, editing, onPress, onQuickField, onQuickEdit }: FieldProps & { onPress: () => void }) {
  const { t } = useTranslation();

  if (editing) {
    return (
      <InlineEdit
        start={transaction.note}
        onSave={(note) => onQuickEdit(transaction, { note: note.trim() })}
        onClose={() => onQuickField(transaction, null)}
      >
        {(value, change) => (
          <input
            autoFocus
            aria-label={t('transactions.noteOf', { name: title })}
            maxLength={200}
            value={value}
            onChange={(event) => change(event.target.value)}
          />
        )}
      </InlineEdit>
    );
  }
  return (
    <button
      type="button"
      className={styles.note}
      aria-label={t('transactions.openDetails', { name: title })}
      data-row-button
      onClick={onPress}
      onDoubleClick={() => quickFieldsOf(transaction).includes('note') && onQuickField(transaction, 'note')}
    >
      {title}
    </button>
  );
}

// The amount of a row, or the box that changes it
export function RowAmount({ transaction, title, editing, onQuickField, onQuickEdit }: FieldProps) {
  const { t } = useTranslation();

  function save(digits: string) {
    // An empty box changes nothing: a transaction always has an amount
    if (Number(digits) > 0) onQuickEdit(transaction, { amount: Number(digits) });
  }

  if (editing) {
    return (
      <span className={styles.amountEdit}>
        <InlineEdit start={String(transaction.amount)} onSave={save} onClose={() => onQuickField(transaction, null)}>
          {(value, change) => <AmountInput autoFocus aria-label={t('transactions.amountOf', { name: title })} value={value} onChange={change} />}
        </InlineEdit>
      </span>
    );
  }
  return (
    <span
      className={`${lineStyles.amount} ${styles.amount}`}
      data-tone={amountTone(transaction)}
      onDoubleClick={() => quickFieldsOf(transaction).includes('amount') && onQuickField(transaction, 'amount')}
    >
      {formatTransactionAmount(transaction)}
    </span>
  );
}
