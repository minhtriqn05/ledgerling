import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import { todayInput } from '../../utils/vnDate.ts';
import { selectableWallets } from '../../utils/wallets.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DebtCategoryField from '../../components/Form/DebtCategoryField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import WalletField from '../../components/Form/WalletField.tsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import { useDebtForm, type DebtForm } from './useDebtForm.ts';

// The day of the debt, today at the latest, and the day it is due, which cannot be before it
function DayFields({ form: { borrowed, fields, change } }: { form: DebtForm }) {
  const { t } = useTranslation();
  return (
    <FieldRow>
      <DateField
        label={t(borrowed ? 'debts.borrowedOn' : 'debts.lentOn')}
        max={todayInput()}
        value={fields.date}
        onChange={(date) => change({ date })}
      />
      <DateField name="dueDate" label={t('entry.due')} clearable min={fields.date} value={fields.dueDate} onChange={(dueDate) => change({ dueDate })} />
    </FieldRow>
  );
}

// "Edit debt". A new one is written down in the entry sheet, as the transaction that opens it. Whether it is borrowed or lent cannot
// change, and its amount never goes below what was already paid back. onSaved(debt) receives the debt returned by the API.
export default function DebtFormDialog({ debt, onSaved, onClose }: { debt: Debt; onSaved: (debt: Debt) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const form = useDebtForm(debt, onSaved);
  const { fields, change, borrowed, saving } = form;

  return (
    <FormDialog title={t('debts.form.edit')} saving={saving} problems={form.problems} submitLabel={t('entry.save')} onSubmit={form.submit} onClose={onClose}>
      <FieldRow>
        <TextField
          name="person"
          label={t(`entry.person.${debt.kind}`)}
          autoComplete="off"
          maxLength={60}
          value={fields.person}
          onChange={(event) => change({ person: event.target.value })}
        />
        <AmountField name="amount" label={t('debts.form.amount')} value={fields.amount} onChange={(amount) => change({ amount })}>
          <OverAvailableNote wallet={form.wallet} amount={borrowed ? 0 : Number(fields.amount)} takenBefore={form.takenBefore} />
          {debt.paid > 0 && <Hint>{t(borrowed ? 'debts.paid' : 'debts.collected', { amount: formatVnd(debt.paid) })}</Hint>}
        </AmountField>
      </FieldRow>
      <WalletField
        label={t('wallets.wallet')}
        wallets={selectableWallets(form.wallets, debt.wallet?._id)}
        value={fields.walletId}
        onChange={(walletId) => change({ walletId })}
        disabled={saving}
      />
      <DebtCategoryField
        categories={form.kindCategories}
        value={fields.categoryId}
        onChange={(categoryId) => change({ categoryId })}
        disabled={saving}
      />
      <DayFields form={form} />
      <NoteField value={fields.note} onChange={(note) => change({ note })} />
    </FormDialog>
  );
}
