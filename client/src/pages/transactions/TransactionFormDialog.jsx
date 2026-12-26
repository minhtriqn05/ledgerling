import { useTranslation } from 'react-i18next';
import { isDebtOpening } from '../../utils/transactionKinds.js';
import { selectableWallets } from '../../utils/wallets.js';
import AmountField from '../../components/Form/AmountField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FieldRow from '../../components/Form/FieldRow.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import NoteField from '../../components/Form/NoteField.jsx';
import WalletField from '../../components/Form/WalletField.jsx';
import Icon from '../../components/Icon.jsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.jsx';
import TagsField from '../../components/QuickAdd/TagsField.jsx';
import CategoryField from './CategoryField.jsx';
import DebtField from './DebtField.jsx';
import TemplateField from './TemplateField.jsx';
import TypeSwitch from './TypeSwitch.jsx';
import { useTransactionForm } from './useTransactionForm.js';
import styles from './TransactionFormDialog.module.css';

// "A payment of the debt with Anh Nam." above an edited debt transaction
function DebtNote({ transaction }) {
  const { t } = useTranslation();
  const { person } = transaction.debt;
  return (
    <p className={styles.debtNote}>
      <Icon name="debt" size={16} />
      <span>{t(isDebtOpening(transaction) ? 'transactions.debt.openingOf' : 'transactions.debt.paymentOf', { person })}</span>
    </p>
  );
}

// "Add transaction" dialog, or "Edit transaction" when `transaction` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// categories: all the user's categories. wallets: all the user's wallets; while there are none the picker is left out and the
// server uses the default wallet. onSaved(transaction) receives the transaction returned by the API.
// onDelete(transaction) (edit only) adds a Delete button; the page deletes, with a few seconds to Undo.
// A debt payment is made here too: in Expense the debt categories that pay a debt back (Trả nợ), in Income the ones that
// collect one (Thu nợ). Choosing one asks for the open debt it is for; the amount cannot be more than what is left, nor the
// day before the day of that debt. A new debt (Đi vay, Cho vay) is made on the Debts page.
export default function TransactionFormDialog({ transaction, categories, wallets = [], onSaved, onClose, onDelete }) {
  const { t } = useTranslation();
  const form = useTransactionForm({ transaction, categories, wallets, onSaved });
  const { fields, change, saving } = form;
  const { type, amount, date, note, tags } = fields;
  const isDebt = transaction?.type === 'debt';

  return (
    <FormDialog
      title={transaction ? t('transactions.edit') : t('transactions.add')}
      saving={saving}
      error={form.error}
      submitLabel={transaction ? t('common.saveChanges') : t('transactions.save')}
      onSubmit={form.submit}
      onDelete={transaction && (() => onDelete(transaction))}
      onClose={onClose}
    >
      <TypeSwitch value={type} onChange={form.changeType} disabled={saving || isDebt} />
      {isDebt && transaction.debt && <DebtNote transaction={transaction} />}

      <AmountField
        id="transaction-amount"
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
        id="transaction-wallet"
        label={t('wallets.wallet')}
        wallets={selectableWallets(wallets, transaction?.wallet?._id)}
        value={fields.walletId}
        onChange={(id) => change({ walletId: id })}
        disabled={saving}
      />

      <FieldRow>
        <DateField id="transaction-date" label={t('common.date')} value={date} onChange={(day) => change({ date: day })} />
        <NoteField id="transaction-note" value={note} onChange={(text) => change({ note: text })} />
      </FieldRow>

      <TagsField
        id="transaction-tags"
        value={tags}
        onChange={(next) => change({ tags: next })}
        suggestions={form.knownTags}
        disabled={saving}
      />

      {form.canBeTemplate && <TemplateField fields={fields} change={change} disabled={saving} />}
    </FormDialog>
  );
}
