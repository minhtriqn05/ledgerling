import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import { amountTone, formatTransactionAmount, isSavingLine, transactionTitle } from '../../utils/transactionKinds.ts';
import FittingNumber from '../../components/Amount/FittingNumber.tsx';
import Button from '../../components/Button/Button.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import TransactionFacts from './TransactionFacts.tsx';
import styles from './TransactionDetails.module.css';

interface TransactionDetailsProps {
  transaction: Transaction;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  autoFocus?: boolean;
}

// The details of one transaction, in the drawer or beside the list. onEdit and onDelete do what the row buttons do.
// A savings line cannot be edited, so it has no Edit button; a note says what Delete does with its money.
// autoFocus: Edit gets the focus when the drawer opens, never Delete: without Edit it is the first button of the drawer,
// "Back", so a second Enter deletes nothing.
export default function TransactionDetails({ transaction, onEdit, onDelete, autoFocus }: TransactionDetailsProps) {
  const { t } = useTranslation();
  const saving = isSavingLine(transaction);
  const isPayment = transaction.type === 'debt';

  return (
    <>
      <div className={styles.hero} data-hue={amountTone(transaction)}>
        <CategoryMark category={transaction.category} size="lg" />
        <FittingNumber className={styles.amount} value={formatTransactionAmount(transaction)} data-details-amount />
        <span className={styles.heroNote}>{transactionTitle(t, transaction)}</span>
      </div>

      <TransactionFacts transaction={transaction} />

      {saving && <p className={styles.lockedNote}>{t(`transactions.savingLocked.${transaction.amount < 0 ? 'withdrawal' : 'deposit'}`)}</p>}

      <div className={styles.actions}>
        {!saving && (
          <Button
            needsNetwork={isPayment}
            variant="secondary"
            icon="edit"
            block
            onClick={() => onEdit(transaction)}
            data-autofocus={autoFocus || undefined}
          >
            {t('common.edit')}
          </Button>
        )}
        <Button needsNetwork={isPayment} variant="danger" icon="trash" block onClick={() => onDelete(transaction)}>
          {t('common.delete')}
        </Button>
      </div>
    </>
  );
}
