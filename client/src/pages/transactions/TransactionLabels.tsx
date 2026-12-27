import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import KindLabel from './KindLabel.tsx';
import LabelPill from './LabelPill.tsx';

// The small labels after the category in the list: "Recurring" when a recurring rule created the transaction, and the
// "Vay nợ" label of a debt transaction.
export default function TransactionLabels({ transaction }: { transaction: Pick<Transaction, 'recurringRuleId' | 'type' | 'debtKind'> }) {
  const { t } = useTranslation();
  return (
    <>
      {transaction.recurringRuleId && <LabelPill icon="repeat">{t('transactions.recurringLabel')}</LabelPill>}
      <KindLabel transaction={transaction} />
    </>
  );
}
