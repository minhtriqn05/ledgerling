import { useTranslation } from 'react-i18next';
import Icon from '../../components/Icon.jsx';
import { isDebtTransaction } from '../../utils/transactionKinds.js';
import styles from './KindLabel.module.css';

// The "Vay nợ" label of a debt transaction (Đi vay, Trả nợ, Cho vay, Thu nợ): it is in the history, but in no income
// or expense total. Other transactions have none.
export default function KindLabel({ transaction }) {
  const { t } = useTranslation();
  if (!isDebtTransaction(transaction)) return null;
  return (
    <span className={styles.label}>
      <Icon name="debt" size={12} />
      {t('transactions.label.debt')}
    </span>
  );
}
