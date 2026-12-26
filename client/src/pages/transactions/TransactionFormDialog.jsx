import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { createTransaction, updateTransaction } from '../../api/transactions.js';
import { createTemplate } from '../../api/templates.js';
import { getDebts } from '../../api/debts.js';
import { getTags } from '../../api/tags.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLoad } from '../../hooks/useLoad.js';
import { formatDate, formatNumber, formatVnd, vndSymbol } from '../../utils/format.js';
import { defaultWalletId, selectableWallets } from '../../utils/wallets.js';
import { DEBT_KIND_OF_PAYMENT, PAYMENT_KIND_OF_TYPE } from '../../utils/debts.js';
import { isDebtOpening, moneyDirection } from '../../utils/transactionKinds.js';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.js';
import Modal from '../../components/Modal/Modal.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import Button from '../../components/Button/Button.jsx';
import Alert from '../../components/Alert/Alert.jsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.jsx';
import TagInput from '../../components/TagInput/TagInput.jsx';
import Icon from '../../components/Icon.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Select from '../../components/Select/Select.jsx';
import styles from './TransactionFormDialog.module.css';
import DatePicker from '../../components/DatePicker/DatePicker.jsx';

// The id of a relation of the API (an object with _id), or the id itself
const idOf = (value) => value?._id ?? value ?? '';

// One row of category chips
function CategoryChips({ categories, selectedId, onSelect, disabled }) {
  return (
    <div className={styles.categoryPicker}>
      {categories.map((c) => {
        const selected = c._id === selectedId;
        return (
          <button
            key={c._id}
            type="button"
            className={`${styles.chip} ${selected ? styles.chipSelected : ''}`}
            style={{ '--tone': c.color }}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onSelect(c._id)}
          >
            {selected ? <Icon name="check" size={14} /> : <CategoryMark category={c} />}
            {c.name}
          </button>
        );
      })}
    </div>
  );
}

// "Add transaction" dialog, or "Edit transaction" when `transaction` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// categories: all the user's categories. wallets: all the user's wallets; while there are none the picker is left out and the
// server uses the default wallet. onSaved(transaction) receives the transaction returned by the API.
// onDelete (edit only) adds a Delete button; the page then shows the delete confirmation.
// A debt payment is made here too: in Expense the debt categories that pay a debt back (Trả nợ), in Income the ones that
// collect one (Thu nợ). Choosing one asks for the open debt it is for; the amount cannot be more than what is left, nor the
// day before the day of that debt. A new debt (Đi vay, Cho vay) is made on the Debts page.
export default function TransactionFormDialog({ transaction, categories, wallets = [], onSaved, onClose, onDelete }) {
  const { t } = useTranslation();
  const typeOptions = [
    { value: 'expense', label: t('common.expense'), tone: 'expense' },
    { value: 'income', label: t('common.income'), tone: 'income' },
  ];
  const isEdit = Boolean(transaction);
  const isDebt = transaction?.type === 'debt';
  const initialDate = transaction ? toDateInput(transaction.date) : todayInput();
  // A debt transaction is shown on the side its money goes: money in with the income, money out with the expenses
  const initialType = isDebt ? (moneyDirection(transaction) === 'in' ? 'income' : 'expense') : (transaction?.type ?? 'expense');

  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : ''); // digits only
  const [categoryId, setCategoryId] = useState(idOf(transaction?.category));
  const [debtId, setDebtId] = useState(idOf(transaction?.debt));
  // What the user chose. Until then: the wallet of the transaction, or the default one (the list can arrive later than the dialog).
  const [chosenWallet, setChosenWallet] = useState(null);
  const walletId = chosenWallet ?? transaction?.wallet?._id ?? defaultWalletId(wallets);
  // What the transaction already took out of this wallet, below 0 when it put money in
  const takenBefore = idOf(transaction?.wallet) === walletId ? (initialType === 'income' ? -transaction.amount : transaction.amount) : 0;
  const [date, setDate] = useState(initialDate);
  const [note, setNote] = useState(transaction?.note ?? '');
  const [tags, setTags] = useState(transaction?.tags ?? []);
  // The tags used before, offered as suggestions. If they cannot be loaded the box simply has none.
  const [knownTags, setKnownTags] = useState([]);
  // The debts a payment can pay back. Without them the form still adds every other transaction.
  const debts = useLoad(getDebts, []);
  // "Save as template": also keeps category + amount + note as a template for the Quick add chips
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    getTags()
      .then((data) => {
        if (!cancelled) setKnownTags(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCategory = categories.find((c) => c._id === categoryId);
  const paymentKind = PAYMENT_KIND_OF_TYPE[type];
  // The usual categories of the type, then the debt categories that work on this side (Trả nợ / Thu nợ).
  // A debt transaction keeps its debt kind, so its edit only offers the categories of that kind, and a usual transaction
  // cannot become a debt payment by an edit (it has no debt).
  const usualCategories = isDebt ? [] : categories.filter((c) => c.type === type);
  const debtCategories =
    isEdit && !isDebt ? [] : categories.filter((c) => c.type === 'debt' && c.debtKind === (isDebt ? transaction.debtKind : paymentKind));
  const showUsual = !isDebt;
  const isPayment = selectedCategory?.type === 'debt' && selectedCategory.debtKind !== 'borrow' && selectedCategory.debtKind !== 'lend';

  // A template makes an income or an expense with one click: a debt payment needs its debt, so it has none
  const canBeTemplate = !isDebt && selectedCategory?.type !== 'debt';

  // The open debts this payment can pay back, and the debt of the transaction itself even when it is settled now
  const ownDebtId = idOf(transaction?.debt);
  const debtOptions = isPayment
    ? (debts.data ?? []).filter(
        (debt) => debt.kind === DEBT_KIND_OF_PAYMENT[selectedCategory.debtKind] && (debt.status === 'open' || debt._id === ownDebtId)
      )
    : [];
  const chosenDebt = debtOptions.find((debt) => debt._id === debtId);
  // What this payment may be at most: what is left, plus its own old amount when it is the same debt
  const maxPayment = chosenDebt ? chosenDebt.remaining + (isEdit && chosenDebt._id === ownDebtId ? transaction.amount : 0) : null;

  // The categories shown depend on the type, so changing the type clears the chosen category and debt.
  function changeType(nextType) {
    if (nextType === type) return; // a click on the type that is already chosen
    setType(nextType);
    setCategoryId('');
    setDebtId('');
  }

  function chooseCategory(id) {
    setCategoryId(id);
    if (!categories.find((c) => c._id === id && c.type === 'debt')) setDebtId('');
  }

  // VND has no decimals: keep only the digits (the box shows them with dots: 185.000).
  function changeAmount(event) {
    setAmount(event.target.value.replace(/\D/g, '').slice(0, 12));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Basic checks first; the server validates again.
    if (!Number(amount)) return setError(t('form.enterAmount'));
    if (!categoryId) return setError(t('form.chooseCategory'));
    if (isPayment && !debtId) return setError(t('transactions.debt.choose'));
    if (maxPayment !== null && Number(amount) > maxPayment) {
      return setError(t('transactions.debt.tooMuch', { amount: formatVnd(maxPayment) }));
    }
    if (!date) return setError(t('form.pickDate'));
    if (chosenDebt && date < toDateInput(chosenDebt.date)) {
      return setError(t('transactions.debt.tooEarly', { date: formatDate(chosenDebt.date) }));
    }

    const data = { categoryId, amount: Number(amount), note: note.trim(), tags };
    if (walletId) data.walletId = walletId;
    // A new payment names its debt; an edit sends it only when it moves to another debt
    if (isPayment && (!isEdit || debtId !== ownDebtId)) data.debtId = debtId;

    setError('');
    setSaving(true);
    try {
      let saved;
      if (isEdit) {
        // Send the date only if it changed, so an untouched date keeps its original time.
        if (date !== initialDate) data.date = fromDateInput(date);
        saved = await updateTransaction(transaction._id, data);
      } else {
        saved = await createTransaction({ ...data, date: fromDateInput(date) });
      }
      // The transaction is saved by now. A template that fails must not look like the transaction failed.
      if (saveTemplate && canBeTemplate) {
        try {
          const name = templateName.trim() || data.note || saved.category.name;
          await createTemplate({ name: name.slice(0, 40), categoryId, amount: data.amount, note: data.note });
          toast.success(t('transactions.templateSaved'));
        } catch (err) {
          toast.error(t('transactions.templateFailed', { reason: getErrorMessage(err) }));
        }
      }
      // The page closes the dialog and reloads the list.
      onSaved(saved);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  }

  function renderDebtField() {
    if (!isPayment) return null;
    if (debts.loading) return <p className={styles.hint}>{t('transactions.debt.loading')}</p>;
    if (debts.error) {
      return (
        <div className={styles.failed}>
          <p className={styles.hint}>{t('transactions.debt.loadFailed')}</p>
          <Button variant="secondary" size="sm" onClick={debts.reload}>
            {t('common.tryAgain')}
          </Button>
        </div>
      );
    }
    if (debtOptions.length === 0) {
      return (
        <p className={styles.hint}>
          <Trans i18nKey={`transactions.debt.none.${selectedCategory.debtKind}`} components={{ a: <Link to="/debts" /> }} />
        </p>
      );
    }
    return (
      <div className={styles.field}>
        <label className={styles.label} htmlFor="transaction-debt">
          {t(`transactions.debt.label.${selectedCategory.debtKind}`)}
        </label>
        <Select
          id="transaction-debt"
          value={debtId}
          disabled={saving}
          options={[
            ...(debtId ? [] : [{ value: '', label: t('transactions.debt.placeholder') }]),
            ...debtOptions.map((debt) => ({
              value: debt._id,
              label: t('transactions.debt.option', { person: debt.person, amount: formatVnd(debt.remaining) }),
            })),
          ]}
          onChange={setDebtId}
        />
        {chosenDebt && (
          <p className={styles.hint}>{t('transactions.debt.left', { amount: formatVnd(maxPayment) })}</p>
        )}
        <p className={styles.hint}>{t(`transactions.debt.interest.${selectedCategory.debtKind}`)}</p>
      </div>
    );
  }

  return (
    <Modal title={isEdit ? t('transactions.edit') : t('transactions.add')} onClose={onClose} busy={saving}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <SegmentedControl block label={t('common.type')} options={typeOptions} value={type} onChange={changeType} disabled={saving || isDebt} />

        {isDebt && transaction.debt && (
          <p className={styles.debtNote}>
            <Icon name="debt" size={16} />
            <span>
              {t(isDebtOpening(transaction) ? 'transactions.debt.openingOf' : 'transactions.debt.paymentOf', { person: transaction.debt.person })}
            </span>
          </p>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="transaction-amount">
            {t('common.amount')}
          </label>
          <div className={styles.amountBox}>
            <input
              id="transaction-amount"
              className={`${styles.amountInput} ${styles[type]}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              data-autofocus
              value={amount ? formatNumber(Number(amount)) : ''}
              onChange={changeAmount}
            />
            <span>{vndSymbol()}</span>
          </div>
          <OverAvailableNote
            wallet={wallets.find((wallet) => wallet._id === walletId)}
            amount={type === 'expense' ? Number(amount) : 0}
            takenBefore={takenBefore}
          />
        </div>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{t('common.category')}</legend>
          {showUsual &&
            (usualCategories.length === 0 ? (
              <p className={styles.hint}>
                <Trans i18nKey={`form.noCategories.${type}`} components={{ a: <Link to="/categories" /> }} />
              </p>
            ) : (
              <CategoryChips categories={usualCategories} selectedId={categoryId} onSelect={chooseCategory} disabled={saving} />
            ))}
          {debtCategories.length > 0 && (
            <div className={styles.debtGroup}>
              {showUsual && (
                <span className={styles.groupLabel}>
                  <Icon name="debt" size={14} />
                  {t('common.debt')}
                </span>
              )}
              <CategoryChips categories={debtCategories} selectedId={categoryId} onSelect={chooseCategory} disabled={saving} />
            </div>
          )}
          {!isEdit && (
            <p className={styles.hint}>
              <Trans i18nKey="transactions.debt.newDebt" components={{ a: <Link to="/debts" /> }} />
            </p>
          )}
        </fieldset>

        {renderDebtField()}

        {wallets.length > 0 && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="transaction-wallet">
              {t('wallets.wallet')}
            </label>
            <Select
              id="transaction-wallet"
              value={walletId}
              options={selectableWallets(wallets, transaction?.wallet?._id).map((wallet) => ({ value: wallet._id, label: wallet.name }))}
              onChange={setChosenWallet}
              disabled={saving}
            />
          </div>
        )}

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="transaction-date">
              {t('common.date')}
            </label>
            <DatePicker
              id="transaction-date"
              value={date}
              onChange={setDate}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="transaction-note">
              {t('common.note')}
            </label>
            <input
              id="transaction-note"
              className={styles.input}
              autoComplete="off"
              placeholder={t('common.optional')}
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="transaction-tags">
            {t('common.tags')}
          </label>
          <TagInput id="transaction-tags" value={tags} onChange={setTags} suggestions={knownTags} disabled={saving} />
        </div>

        {canBeTemplate && (
          <div className={styles.field}>
            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={saveTemplate}
                disabled={saving}
                onChange={(event) => setSaveTemplate(event.target.checked)}
              />
              {t('transactions.saveAsTemplate')}
            </label>
            {saveTemplate && (
              <>
                <label className={styles.srOnly} htmlFor="template-name">
                  {t('transactions.templateName')}
                </label>
                <input
                  id="template-name"
                  className={styles.input}
                  autoComplete="off"
                  placeholder={t('transactions.templatePlaceholder')}
                  maxLength={40}
                  value={templateName}
                  disabled={saving}
                  onChange={(event) => setTemplateName(event.target.value)}
                />
                <p className={styles.hint}>{t('transactions.templateHint')}</p>
              </>
            )}
          </div>
        )}

        {error && <Alert>{error}</Alert>}

        <div className={styles.actions}>
          {isEdit && (
            <Button needsNetwork variant="danger" className={styles.deleteButton} onClick={() => onDelete(transaction)} disabled={saving}>
              {t('common.delete')}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button needsNetwork type="submit" disabled={saving}>
            {saving ? t('common.saving') : isEdit ? t('common.saveChanges') : t('transactions.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
