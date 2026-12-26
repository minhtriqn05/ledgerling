import { useTranslation } from 'react-i18next';
import { isDebtTransaction } from '../../utils/transactionKinds.js';
import LabelPill from './LabelPill.jsx';

// The "Vay nợ" label of a debt transaction (Đi vay, Trả nợ, Cho vay, Thu nợ): it is in the history, but in no income
// or expense total. Other transactions have none.
export default function KindLabel({ transaction }) {
  const { t } = useTranslation();
  return isDebtTransaction(transaction) ? <LabelPill icon="debt">{t('transactions.label.debt')}</LabelPill> : null;
}
