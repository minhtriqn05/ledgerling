import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createDebt, updateDebt } from '../../api/debts.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatNumber, formatVnd, vndSymbol } from '../../utils/format.js';
import { defaultWalletId, selectableWallets } from '../../utils/wallets.js';
import { fromDateInput, toDateInput, todayInput } from '../../utils/vnDate.js';
import Modal from '../../components/Modal/Modal.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import Button from '../../components/Button/Button.jsx';
import Alert from '../../components/Alert/Alert.jsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.jsx';
import Select from '../../components/Select/Select.jsx';
import DatePicker from '../../components/DatePicker/DatePicker.jsx';
// Same fields as the "Add transaction" dialog, so it uses the same styles
import fields from '../transactions/TransactionFormDialog.module.css';

// "Borrow money" / "Lend money" dialog (a new debt), or "Edit debt" when `debt` is given.
// A new debt is opened by one transaction: money comes into the wallet for borrow (Đi vay) and leaves it for lend
// (Cho vay). The kind cannot change afterwards, and the amount never below what was already paid back.
// kind: the kind a new debt starts with. categories: the user's categories, for the choice of the debt category when
// there is more than one of the kind. onSaved(debt) receives the debt returned by the API.
export default function DebtFormDialog({ debt, kind: startKind = 'borrow', wallets = [], categories = [], onSaved, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(debt);
  const initialDate = debt ? toDateInput(debt.date) : todayInput();

  const [kind, setKind] = useState(debt?.kind ?? startKind);
  const [person, setPerson] = useState(debt?.person ?? '');
  const [amount, setAmount] = useState(debt ? String(debt.principal) : ''); // digits only
  const [chosenWallet, setChosenWallet] = useState(null);
  const walletId = chosenWallet ?? debt?.wallet?._id ?? defaultWalletId(wallets);
  const [date, setDate] = useState(initialDate);
  const [dueDate, setDueDate] = useState(debt?.dueDate ? toDateInput(debt.dueDate) : '');
  const [note, setNote] = useState(debt?.note ?? '');
  const [chosenCategory, setChosenCategory] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // The debt categories of this kind: the system one (Đi vay / Cho vay) and the user's own
  const kindCategories = categories.filter((c) => c.type === 'debt' && c.debtKind === kind);
  const categoryId = chosenCategory ?? debt?.category?._id ?? (kindCategories.find((c) => c.system) ?? kindCategories[0])?._id;

  const kindOptions = [
    { value: 'borrow', label: t('debts.kind.borrow'), tone: 'income' },
    { value: 'lend', label: t('debts.kind.lend'), tone: 'expense' },
  ];

  function changeKind(next) {
    setKind(next);
    setChosenCategory(null);
  }

  // VND has no decimals: keep only the digits (the box shows them with dots: 5.000.000).
  function changeAmount(event) {
    setAmount(event.target.value.replace(/\D/g, '').slice(0, 12));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Basic checks first; the server validates again.
    if (!person.trim()) return setError(t('debts.form.enterPerson'));
    if (!Number(amount)) return setError(t('form.enterAmount'));
    if (isEdit && Number(amount) < debt.paid) return setError(t('debts.form.belowPaid', { amount: formatVnd(debt.paid) }));
    if (!date) return setError(t('form.pickDate'));
    // Same format, so comparing the strings compares the days
    if (dueDate && dueDate < date) return setError(t('errors.DUE_BEFORE_DATE'));

    const data = { person: person.trim(), amount: Number(amount), note: note.trim(), dueDate: dueDate || null };
    if (walletId) data.walletId = walletId;
    if (categoryId && (!isEdit || categoryId !== debt.category?._id)) data.categoryId = categoryId;

    setError('');
    setSaving(true);
    try {
      let saved;
      if (isEdit) {
        // Send the date only if it changed, so an untouched date keeps its original time.
        if (date !== initialDate) data.date = fromDateInput(date);
        saved = await updateDebt(debt._id, data);
      } else {
        saved = await createDebt({ ...data, kind, date: fromDateInput(date) });
      }
      onSaved(saved);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  }

  const borrowed = kind === 'borrow';

  return (
    <Modal title={isEdit ? t('debts.form.edit') : t(borrowed ? 'debts.form.newBorrow' : 'debts.form.newLend')} onClose={onClose} busy={saving}>
      <form className={fields.form} onSubmit={handleSubmit} noValidate>
        <SegmentedControl block label={t('debts.form.kind')} options={kindOptions} value={kind} onChange={changeKind} disabled={saving || isEdit} />
        <p className={fields.hint}>{t(isEdit ? 'debts.form.kindLocked' : `debts.form.kindHint.${kind}`)}</p>

        <div className={fields.field}>
          <label className={fields.label} htmlFor="debt-person">
            {t(borrowed ? 'debts.form.lender' : 'debts.form.borrower')}
          </label>
          <input
            id="debt-person"
            className={fields.input}
            autoComplete="off"
            placeholder={t('debts.form.personPlaceholder')}
            maxLength={60}
            data-autofocus
            value={person}
            onChange={(event) => setPerson(event.target.value)}
          />
        </div>

        <div className={fields.field}>
          <label className={fields.label} htmlFor="debt-amount">
            {t('debts.form.amount')}
          </label>
          <div className={fields.amountBox}>
            <input
              id="debt-amount"
              className={`${fields.amountInput} ${borrowed ? fields.income : fields.expense}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={amount ? formatNumber(Number(amount)) : ''}
              onChange={changeAmount}
            />
            <span>{vndSymbol()}</span>
          </div>
          <OverAvailableNote
            wallet={wallets.find((wallet) => wallet._id === walletId)}
            amount={borrowed ? 0 : Number(amount)}
            takenBefore={debt?.wallet?._id === walletId ? debt?.principal : 0}
          />
          {isEdit && debt.paid > 0 && (
            <p className={fields.hint}>{t(borrowed ? 'debts.paid' : 'debts.collected', { amount: formatVnd(debt.paid) })}</p>
          )}
        </div>

        {wallets.length > 0 && (
          <div className={fields.field}>
            <label className={fields.label} htmlFor="debt-wallet">
              {t(borrowed ? 'debts.form.walletIn' : 'debts.form.walletOut')}
            </label>
            <Select
              id="debt-wallet"
              value={walletId}
              options={selectableWallets(wallets, debt?.wallet?._id).map((wallet) => ({ value: wallet._id, label: wallet.name }))}
              onChange={setChosenWallet}
              disabled={saving}
            />
          </div>
        )}

        {kindCategories.length > 1 && (
          <div className={fields.field}>
            <label className={fields.label} htmlFor="debt-category">
              {t('common.category')}
            </label>
            <Select
              id="debt-category"
              value={categoryId}
              options={kindCategories.map((c) => ({ value: c._id, label: c.name }))}
              onChange={setChosenCategory}
              disabled={saving}
            />
          </div>
        )}

        <div className={fields.row}>
          <div className={fields.field}>
            <label className={fields.label} htmlFor="debt-date">
              {t(borrowed ? 'debts.borrowedOn' : 'debts.lentOn')}
            </label>
            <DatePicker id="debt-date" value={date} max={todayInput()} onChange={setDate} />
          </div>
          <div className={fields.field}>
            <label className={fields.label} htmlFor="debt-due">
              {t('debts.form.dueDate')}
            </label>
            <DatePicker id="debt-due" clearable value={dueDate} min={date || undefined} onChange={setDueDate} />
          </div>
        </div>

        <div className={fields.field}>
          <label className={fields.label} htmlFor="debt-note">
            {t('common.note')}
          </label>
          <input
            id="debt-note"
            className={fields.input}
            autoComplete="off"
            placeholder={t('common.optional')}
            maxLength={200}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        {error && <Alert>{error}</Alert>}

        <div className={fields.actions}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button needsNetwork type="submit" disabled={saving}>
            {saving ? t('common.saving') : isEdit ? t('common.saveChanges') : t('debts.form.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
