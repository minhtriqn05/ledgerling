import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import { isDebtOpening } from '../../utils/transactionKinds.ts';
import { selectableWallets } from '../../utils/wallets.ts';
import DemoHint from '../../components/DemoHint/DemoHint.tsx';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import WalletField from '../../components/Form/WalletField.tsx';
import Icon from '../../components/Icon.tsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.tsx';
import TagsField from '../../components/QuickAdd/TagsField.tsx';
import CategoryField from './CategoryField.tsx';
import DebtField from './DebtField.tsx';
import TemplateField from './TemplateField.tsx';
import TypeSwitch from './TypeSwitch.tsx';
import { useTransactionForm, type TransactionFormOptions } from './useTransactionForm.ts';
import styles from './TransactionFormDialog.module.css';

// "A payment of the debt with Anh Nam." above an edited debt transaction
function DebtNote({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation();
  // Only drawn for a transaction with a debt
  const { person } = transaction.debt!;
  return (
    <p className={styles.debtNote}>
      <Icon name="debt" size={16} />
      <span>{t(isDebtOpening(transaction) ? 'transactions.debt.openingOf' : 'transactions.debt.paymentOf', { person })}</span>
    </p>
  );
}

// "Add transaction" dialog, or "Edit transaction" when `transaction` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// categories: what useAnswer gives for all of them. wallets: all the user's wallets; while there are none the picker is left
// out and the server uses the default wallet. onShow(transaction) runs when it is in the lists, which is before the API has
// answered. onSaved(transaction) receives the one returned by the API.
// onDelete(transaction) (edit only) adds a Delete button; the page deletes, with a few seconds to Undo.
// A debt payment is made here too: in Expense the debt categories that pay a debt back (Trả nợ), in Income the ones that
// collect one (Thu nợ). Choosing one asks for the open debt it is for; the amount cannot be more than what is left, nor the
// day before the day of that debt. A new debt (Đi vay, Cho vay) is made on the Debts page.
interface TransactionFormDialogProps extends Omit<TransactionFormOptions, 'wallets'> {
  wallets?: TransactionFormOptions['wallets'];
  onClose: () => void;
  onDelete: (transaction: Transaction) => void;
}

export default function TransactionFormDialog(
  { transaction, categories, wallets = [], onShow, onSaved, onClose, onDelete }: TransactionFormDialogProps
) {
  const { t } = useTranslation();
  const form = useTransactionForm({ transaction, categories, wallets, onShow, onSaved });
  const { fields, change, saving } = form;
  const { type, amount, date, note, tags } = fields;
  const isDebt = transaction?.type === 'debt';

  return (
    <FormDialog
      title={transaction ? t('transactions.edit') : t('transactions.add')}
      saving={saving}
      away={form.away}
      problems={form.problems}
      needsNetwork={form.needsNetwork}
      whyNetwork={t('offline.debtWhy')}
      submitLabel={transaction ? t('common.saveChanges') : t('transactions.save')}
      onSubmit={form.submit}
      onDelete={transaction ? () => onDelete(transaction) : undefined}
      onClose={onClose}
    >
      <DemoHint />
      <TypeSwitch value={type} onChange={form.changeType} disabled={saving || isDebt} />
      {isDebt && transaction.debt && <DebtNote transaction={transaction} />}

      <AmountField
        name="amount"
        label={t('common.amount')}
        tone={type}
        data-autofocus
        value={amount}
        onChange={(digits) => change({ amount: digits })}
      >
        <OverAvailableNote wallet={form.wallet} amount={type === 'expense' ? Number(amount) : 0} takenBefore={form.takenBefore} />
      </AmountField>

      <CategoryField
        transaction={transaction}
        type={type}
        categories={categories}
        selectedId={fields.categoryId}
        onSelect={form.chooseCategory}
        disabled={saving}
      />
      <DebtField payment={form.payment} value={fields.debtId} onChange={(id) => change({ debtId: id })} disabled={saving} />

      <WalletField
        label={t('wallets.wallet')}
        wallets={selectableWallets(wallets, transaction?.wallet?._id)}
        value={fields.walletId}
        onChange={(id) => change({ walletId: id })}
        disabled={saving}
      />

      <FieldRow>
        <DateField name="date" label={t('common.date')} value={date} onChange={(day) => change({ date: day })} />
        <NoteField value={note} onChange={(text) => change({ note: text })} />
      </FieldRow>

      <TagsField value={tags} onChange={(next) => change({ tags: next })} suggestions={form.knownTags} disabled={saving} />

      {form.canBeTemplate && <TemplateField fields={fields} change={change} disabled={saving} />}
    </FormDialog>
  );
}
