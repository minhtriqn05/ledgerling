import { useTranslation } from 'react-i18next';
import type { Row } from '../../outbox/entry.ts';
import { formatDayMonth } from '../../utils/format.ts';
import { categoryName, transactionTitle } from '../../utils/transactionKinds.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import LongList from '../../components/LongList/LongList.tsx';
import KindLabel from '../transactions/KindLabel.tsx';
import TransactionAmount from '../transactions/TransactionAmount.tsx';
import WaitingLabel from '../transactions/WaitingLabel.tsx';
import styles from './TransactionRows.module.css';

// Transactions as rows like on a bank statement: the note (else the category), the category with the day, the amount.
// A debt transaction has the "Vay nợ" label, and the sign follows the money of the wallet.
// showDate = false: a list of one day, where the day is already in the title.
export default function TransactionRows({ transactions, showDate = true }: { transactions: Row[]; showDate?: boolean }) {
  const { t } = useTranslation();

  return (
    <LongList items={transactions}>
      {(shown) => (
        <ul className={styles.list}>
          {shown.map((transaction) => (
            <li key={transaction._id} className={styles.row}>
              <CategoryMark category={transaction.category} size="lg" />
              <span className={styles.text}>
                <strong>{transactionTitle(t, transaction)}</strong>
                <span>
                  {categoryName(t, transaction)}
                  {showDate && ` · ${formatDayMonth(transaction.date)}`}
                  <KindLabel transaction={transaction} />
                  <WaitingLabel waiting={transaction.waiting} />
                </span>
              </span>
              <TransactionAmount as="strong" transaction={transaction} className={styles.amount} />
            </li>
          ))}
        </ul>
      )}
    </LongList>
  );
}
