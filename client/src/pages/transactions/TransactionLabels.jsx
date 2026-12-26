import { useTranslation } from 'react-i18next';
import Icon from '../../components/Icon.jsx';
import KindLabel from './KindLabel.jsx';
import styles from './TransactionLabels.module.css';

// The small labels after the category in the list: "Recurring" when a recurring rule created the transaction, and the
// "Vay nợ" label of a debt transaction.
export default function TransactionLabels({ transaction }) {
  const { t } = useTranslation();

  return (
    <>
      {transaction.recurringRuleId && (
        <span className={styles.recurring}>
          <Icon name="repeat" size={12} />
          {t('transactions.recurringLabel')}
        </span>
      )}
      <KindLabel transaction={transaction} />
    </>
  );
}
