import { useTranslation } from 'react-i18next';
import KindLabel from './KindLabel.jsx';
import LabelPill from './LabelPill.jsx';

// The small labels after the category in the list: "Recurring" when a recurring rule created the transaction, and the
// "Vay nợ" label of a debt transaction.
export default function TransactionLabels({ transaction }) {
  const { t } = useTranslation();
  return (
    <>
      {transaction.recurringRuleId && <LabelPill icon="repeat">{t('transactions.recurringLabel')}</LabelPill>}
      <KindLabel transaction={transaction} />
    </>
  );
}
