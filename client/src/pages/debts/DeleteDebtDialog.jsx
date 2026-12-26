import { useTranslation } from 'react-i18next';
import { deleteDebt } from '../../api/debts.js';
import { takeFrom } from '../../data/patch.js';
import { allDebts } from '../../data/queries.js';
import { formatVnd } from '../../utils/format.js';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx';

// "Are you sure?" step before a debt and all its transactions are deleted: its payments and the one that opened it.
// Its card goes at once; onDeleted() runs after the API said OK.
export default function DeleteDebtDialog({ debt, onDeleted, onClose }) {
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
