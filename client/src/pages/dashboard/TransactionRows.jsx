import { useTranslation } from 'react-i18next';
import { formatDayMonth } from '../../utils/format.js';
import { amountTone, categoryName, formatTransactionAmount, transactionTitle } from '../../utils/transactionKinds.js';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import KindLabel from '../transactions/KindLabel.jsx';
import styles from './TransactionRows.module.css';

// Transactions as rows like on a bank statement: the note (else the category), the category with the day, the amount.
// A debt transaction has the "Vay nợ" label, and the sign follows the money of the wallet.
// showDate = false: a list of one day, where the day is already in the title.
export default function TransactionRows({ transactions, showDate = true }) {
  const { t } = useTranslation();

  return (
    <ul className={styles.list}>
      {transactions.map((transaction) => (
        <li key={transaction._id} className={styles.row}>
          <CategoryMark category={transaction.category} size="lg" />
          <span className={styles.text}>
            <strong>{transactionTitle(t, transaction)}</strong>
            <span>
              {categoryName(t, transaction)}
              {showDate && ` · ${formatDayMonth(transaction.date)}`}
              <KindLabel transaction={transaction} />
            </span>
          </span>
          <strong className={`${styles.amount} ${styles[amountTone(transaction)]}`}>{formatTransactionAmount(transaction)}</strong>
        </li>
      ))}
    </ul>
  );
}
