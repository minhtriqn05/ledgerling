import { useTranslation } from 'react-i18next';
import { deleteDebt } from '../../api/debts.ts';
import type { Debt } from '../../api/types.ts';
import { takeFrom } from '../../data/patch.ts';
import { allDebts } from '../../data/queries.ts';
import { formatVnd } from '../../utils/format.ts';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.tsx';

// "Are you sure?" step before a debt and all its transactions are deleted: its payments and the one that opened it.
// Its card goes at once; onDeleted() runs after the API said OK.
export default function DeleteDebtDialog({ debt, onDeleted, onClose }: { debt: Debt; onDeleted: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('debts.deleteQuestion')}
      name={debt.person}
      details={`${t(`debts.kind.${debt.kind}`)} · ${formatVnd(debt.principal)}`}
      text={t('debts.deleteText', { count: debt.payments + 1 })}
      action={() => deleteDebt(debt._id)}
      show={() => takeFrom(allDebts.key, debt._id)}
      onDone={onDeleted}
      onClose={onClose}
    />
  );
}
