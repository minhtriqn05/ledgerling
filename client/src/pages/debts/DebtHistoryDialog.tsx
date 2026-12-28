import { useTranslation } from 'react-i18next';
import { deleteTransaction } from '../../api/transactions.ts';
import type { Debt } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { forget, keep } from '../../data/patch.ts';
import { historyOfDebt } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { amountTone, formatTransactionAmount, isDebtOpening } from '../../utils/transactionKinds.ts';
import Button from '../../components/Button/Button.tsx';
import Facts, { Fact } from '../../components/Facts/Facts.tsx';
import MoneyHistoryDialog from '../../components/MoneyHistoryDialog/MoneyHistoryDialog.tsx';

type Entry = NonNullable<Debt['history']>[number];

interface DebtHistoryDialogProps {
  debt: Debt;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

// What stands on the debt beside its numbers: the day, the due date, the wallet and the note
function DebtFacts({ debt }: { debt: Debt }) {
  const { t } = useTranslation();
  return (
    <Facts>
      <Fact name={t(debt.kind === 'borrow' ? 'debts.borrowedOn' : 'debts.lentOn')}>{formatDate(debt.date)}</Fact>
      {debt.dueDate && <Fact name={t('debts.dueDate')}>{formatDate(debt.dueDate)}</Fact>}
      {debt.wallet && <Fact name={t('debts.wallet')}>{debt.wallet.name}</Fact>}
      {debt.note && <Fact name={t('common.note')}>{debt.note}</Fact>}
    </Facts>
  );
}

// Everything about one debt: what it is, and every transaction of it, newest first: the payments (with a delete button for one made
// by mistake) and, at the bottom, the transaction that opened it. It loads the debt itself.
export default function DebtHistoryDialog({ debt, onEdit, onDelete, onClose }: DebtHistoryDialogProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const history = historyOfDebt(debt._id);
  const state = useAnswer(history);
  const full = state.data;

  // What opened the debt has no delete button: it goes only together with the whole debt
  function describe(entry: Entry) {
    const opening = isDebtOpening(entry);
    return {
      // The rows are drawn from the history, so the debt is there
      kind: opening ? t(`debts.kind.${full!.kind}`) : entry.category?.name,
      amount: formatTransactionAmount(entry),
      tone: amountTone(entry),
      deleteLabel: opening ? null : t('debts.history.deletePayment', { amount: formatVnd(entry.amount) }),
    };
  }

  async function handleDelete({ _id }: Entry) {
    await deleteTransaction(_id);
    toast.success(t('debts.history.deleted'));
    // Its row goes at once. The sums come with the new history, and when that does not come, the old ones must not stay on
    // screen.
    // What is kept under this key is the debt with its history
    keep<Debt>(history.key, (current) => ({ ...current, history: current.history!.filter((item) => item._id !== _id) }));
    state.reload().then(({ isError }) => isError && forget(history.key));
  }

  return (
    <MoneyHistoryDialog
      title={t('debts.history.title', { name: debt.person })}
      state={state}
      loadingText={t('debts.history.loading')}
      summary={
        full && (
          <>
            <DebtFacts debt={full} />
            <p>
              {t(full.kind === 'borrow' ? 'debts.history.summaryBorrow' : 'debts.history.summaryLend', {
                paid: formatVnd(full.paid),
                principal: formatVnd(full.principal),
              })}
            </p>
          </>
        )
      }
      entries={full?.history}
      describe={describe}
      question={{ title: t('debts.history.deleteQuestion'), text: t('debts.history.deleteText') }}
      onDelete={handleDelete}
      actions={
        <>
          <Button needsNetwork variant="danger" onClick={onDelete}>
            {t('common.delete')}
          </Button>
          <Button needsNetwork variant="secondary" onClick={onEdit}>
            {t('common.edit')}
          </Button>
        </>
      }
      onClose={onClose}
    />
  );
}
