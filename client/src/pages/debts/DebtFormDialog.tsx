import { useTranslation } from 'react-i18next';
import type { Category, Debt, Wallet } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import { todayInput } from '../../utils/vnDate.ts';
import { selectableWallets } from '../../utils/wallets.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import WalletField from '../../components/Form/WalletField.tsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import DebtCategoryField from './DebtCategoryField.tsx';
import { useDebtForm } from './useDebtForm.ts';

interface KindFieldProps {
  value: Debt['kind'];
  onChange: (kind: Debt['kind']) => void;
  locked: boolean;
  saving: boolean;
}

// Borrowed or lent, and what that does to the money. locked: the kind of a debt that exists cannot change.
function KindField({ value, onChange, locked, saving }: KindFieldProps) {
  const { t } = useTranslation();
  const options = [
    { value: 'lend' as const, label: t('debts.kind.lend') },
    { value: 'borrow' as const, label: t('debts.kind.borrow') },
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

interface DayFieldsProps {
  borrowed: boolean;
  fields: { date: string; dueDate: string };
  change: (changes: { date?: string; dueDate?: string }) => void;
}

// The day of the debt, today at the latest, and the day it is due, which cannot be before it
function DayFields({ borrowed, fields, change }: DayFieldsProps) {
  const { t } = useTranslation();
  return (
    <FieldRow>
      <DateField
        label={t(borrowed ? 'debts.borrowedOn' : 'debts.lentOn')}
        max={todayInput()}
        value={fields.date}
        onChange={(date) => change({ date })}
      />
      <DateField
        name="dueDate"
        label={t('debts.form.dueDate')}
        clearable
        min={fields.date}
        value={fields.dueDate}
        onChange={(dueDate) => change({ dueDate })}
      />
    </FieldRow>
  );
}

interface DebtFormDialogProps {
  debt: Debt | null | undefined;
  kind?: Debt['kind'];
  wallets?: Wallet[];
  categories?: Category[];
  onSaved: (debt: Debt) => void;
  onClose: () => void;
}

// "Borrow money" / "Lend money" dialog (a new debt), or "Edit debt" when `debt` is given.
// A new debt is opened by one transaction: money comes into the wallet for borrow (Đi vay) and leaves it for lend
// (Cho vay). The kind cannot change afterwards, and the amount never below what was already paid back.
// kind: the kind a new debt starts with. categories: the user's categories, for the choice of the debt category when
// there is more than one of the kind. onSaved(debt) receives the debt returned by the API.
export default function DebtFormDialog({ debt, kind = 'borrow', wallets = [], categories = [], onSaved, onClose }: DebtFormDialogProps) {
  const { t } = useTranslation();
  const form = useDebtForm({ debt, kind, wallets, categories, onSaved });
  const { fields, change, saving } = form;
  const borrowed = fields.kind === 'borrow';

  return (
    <FormDialog
      title={debt ? t('debts.form.edit') : t(borrowed ? 'debts.form.newBorrow' : 'debts.form.newLend')}
      saving={saving}
      problems={form.problems}
      submitLabel={debt ? t('common.saveChanges') : t('debts.form.save')}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <KindField value={fields.kind} onChange={form.changeKind} locked={Boolean(debt)} saving={saving} />
      <TextField
        name="person"
        label={t(borrowed ? 'debts.form.lender' : 'debts.form.borrower')}
        autoComplete="off"
        placeholder={t('debts.form.personPlaceholder')}
        maxLength={60}
        data-autofocus
        value={fields.person}
        onChange={(event) => change({ person: event.target.value })}
      />
      <AmountField
        name="amount"
        label={t('debts.form.amount')}
        tone={borrowed ? 'income' : 'expense'}
        value={fields.amount}
        onChange={(amount) => change({ amount })}
      >
        <OverAvailableNote wallet={form.wallet} amount={borrowed ? 0 : Number(fields.amount)} takenBefore={form.takenBefore} />
        {debt && debt.paid > 0 && <Hint>{t(borrowed ? 'debts.paid' : 'debts.collected', { amount: formatVnd(debt.paid) })}</Hint>}
      </AmountField>
      <WalletField
        label={t(borrowed ? 'debts.form.walletIn' : 'debts.form.walletOut')}
        wallets={selectableWallets(wallets, debt?.wallet?._id)}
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
      <DayFields borrowed={borrowed} fields={fields} change={change} />
      <NoteField value={fields.note} onChange={(note) => change({ note })} />
    </FormDialog>
  );
}
