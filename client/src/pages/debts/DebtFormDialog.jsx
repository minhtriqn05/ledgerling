import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import { todayInput } from '../../utils/vnDate.js';
import { selectableWallets } from '../../utils/wallets.js';
import AmountField from '../../components/Form/AmountField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FieldRow from '../../components/Form/FieldRow.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import NoteField from '../../components/Form/NoteField.jsx';
import WalletField from '../../components/Form/WalletField.jsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import TextField from '../../components/TextField/TextField.jsx';
import DebtCategoryField from './DebtCategoryField.jsx';
import { useDebtForm } from './useDebtForm.js';

// Borrowed or lent, and what that does to the money. locked: the kind of a debt that exists cannot change.
function KindField({ value, onChange, locked, saving }) {
  const { t } = useTranslation();
  const options = [
    { value: 'borrow', label: t('debts.kind.borrow'), tone: 'income' },
    { value: 'lend', label: t('debts.kind.lend'), tone: 'expense' },
  ];
  return (
    <>
      <SegmentedControl
        block
        label={t('debts.form.kind')}
        options={options}
        value={value}
        onChange={onChange}
        disabled={saving || locked}
      />
      <Hint>{t(locked ? 'debts.form.kindLocked' : `debts.form.kindHint.${value}`)}</Hint>
    </>
  );
}

// The day of the debt, today at the latest, and the day it is due, which cannot be before it
function DayFields({ borrowed, fields, change }) {
  const { t } = useTranslation();
  return (
    <FieldRow>
      <DateField
        id="debt-date"
        label={t(borrowed ? 'debts.borrowedOn' : 'debts.lentOn')}
        max={todayInput()}
        value={fields.date}
        onChange={(date) => change({ date })}
      />
      <DateField
        id="debt-due"
        label={t('debts.form.dueDate')}
        clearable
        min={fields.date}
        value={fields.dueDate}
        onChange={(dueDate) => change({ dueDate })}
      />
    </FieldRow>
  );
}

// "Borrow money" / "Lend money" dialog (a new debt), or "Edit debt" when `debt` is given.
// A new debt is opened by one transaction: money comes into the wallet for borrow (Đi vay) and leaves it for lend
// (Cho vay). The kind cannot change afterwards, and the amount never below what was already paid back.
// kind: the kind a new debt starts with. categories: the user's categories, for the choice of the debt category when
// there is more than one of the kind. onSaved(debt) receives the debt returned by the API.
export default function DebtFormDialog({ debt, kind = 'borrow', wallets = [], categories = [], onSaved, onClose }) {
  const { t } = useTranslation();
  const form = useDebtForm({ debt, kind, wallets, categories, onSaved });
  const { fields, change, saving } = form;
  const borrowed = fields.kind === 'borrow';

  return (
    <FormDialog
      title={debt ? t('debts.form.edit') : t(borrowed ? 'debts.form.newBorrow' : 'debts.form.newLend')}
      saving={saving}
      error={form.error}
      submitLabel={debt ? t('common.saveChanges') : t('debts.form.save')}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <KindField value={fields.kind} onChange={form.changeKind} locked={Boolean(debt)} saving={saving} />
      <TextField
        id="debt-person"
        label={t(borrowed ? 'debts.form.lender' : 'debts.form.borrower')}
        autoComplete="off"
        placeholder={t('debts.form.personPlaceholder')}
        maxLength={60}
        data-autofocus
        value={fields.person}
        onChange={(event) => change({ person: event.target.value })}
      />
      <AmountField
        id="debt-amount"
        label={t('debts.form.amount')}
        tone={borrowed ? 'income' : 'expense'}
        value={fields.amount}
        onChange={(amount) => change({ amount })}
      >
        <OverAvailableNote wallet={form.wallet} amount={borrowed ? 0 : Number(fields.amount)} takenBefore={form.takenBefore} />
        {debt?.paid > 0 && <Hint>{t(borrowed ? 'debts.paid' : 'debts.collected', { amount: formatVnd(debt.paid) })}</Hint>}
      </AmountField>
      <WalletField
        id="debt-wallet"
        label={t(borrowed ? 'debts.form.walletIn' : 'debts.form.walletOut')}
        wallets={selectableWallets(wallets, debt?.wallet?._id)}
        value={fields.walletId}
        onChange={(walletId) => change({ walletId })}
        disabled={saving}
      />
      <DebtCategoryField
        id="debt-category"
        categories={form.kindCategories}
        value={fields.categoryId}
        onChange={(categoryId) => change({ categoryId })}
        disabled={saving}
      />
      <DayFields borrowed={borrowed} fields={fields} change={change} />
      <NoteField id="debt-note" value={fields.note} onChange={(note) => change({ note })} />
    </FormDialog>
  );
}
