import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import { isDebtTransaction } from '../../utils/transactionKinds.ts';
import LabelPill from './LabelPill.tsx';

// The "Vay nợ" label of a debt transaction (Đi vay, Trả nợ, Cho vay, Thu nợ): it is in the history, but in no income
// or expense total. Other transactions have none.
export default function KindLabel({ transaction }: { transaction: Pick<Transaction, 'type' | 'debtKind'> }) {
  const { t } = useTranslation();
  return isDebtTransaction(transaction) ? <LabelPill icon="debt">{t('transactions.label.debt')}</LabelPill> : null;
}
