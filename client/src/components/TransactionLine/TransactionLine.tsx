import { useTranslation } from 'react-i18next';
import type { Row } from '../../outbox/entry.ts';
import { stableKey } from '../../data/patch.ts';
import { useJustAdded } from '../../hooks/useJustAdded.ts';
import { lockedWhile } from '../../utils/locked.ts';
import { amountTone, formatTransactionAmount } from '../../utils/transactionKinds.ts';
import { transactionTitle } from '../../utils/transactionNames.ts';
import { useAppOutlet } from '../AppLayout/appOutlet.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import LineText from './LineText.tsx';
import styles from './TransactionLine.module.css';

function TransactionLine({ transaction, showDate }: { transaction: Row; showDate: boolean }) {
  const { t } = useTranslation();
  const { openDetails } = useAppOutlet();
  const isFresh = useJustAdded(transaction);
  return (
    <li data-testid="transaction-line" {...lockedWhile(transaction.saving)}>
      <button type="button" className={styles.line} data-fresh={isFresh || undefined} aria-haspopup="dialog" onClick={() => openDetails(transaction)}>
        <CategoryMark category={transaction.category} />
        <span className={styles.words}>
          <b>{transactionTitle(t, transaction)}</b>
          <LineText transaction={transaction} showDate={showDate} />
        </span>
        <span className={styles.amount} data-tone={amountTone(transaction)}>
          {formatTransactionAmount(transaction)}
        </span>
      </button>
    </li>
  );
}

// A few transactions, as on the Dashboard: a press on one shows its details. The Transactions page has a row of its own, which can do
// more (pages/transactions/TransactionRow.tsx).
export default function TransactionLines({ transactions, showDate = false }: { transactions: Row[]; showDate?: boolean }) {
  return (
    <ul className={styles.list}>
      {transactions.map((transaction) => (
        <TransactionLine key={stableKey(transaction)} transaction={transaction} showDate={showDate} />
      ))}
    </ul>
  );
}
