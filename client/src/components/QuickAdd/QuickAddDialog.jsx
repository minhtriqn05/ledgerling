import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { getCategories } from '../../api/categories.js';
import { getTags } from '../../api/tags.js';
import { deleteTemplate, getTemplates } from '../../api/templates.js';
import { getWallets } from '../../api/wallets.js';
import { createTransaction } from '../../api/transactions.js';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLoad } from '../../hooks/useLoad.js';
import { useOfflineLock } from '../../hooks/useOnline.js';
import { formatNumber, formatVnd, vndSymbol } from '../../utils/format.js';
import { parseQuickAdd } from '../../utils/quickAdd.js';
import { activeWallets, defaultWalletId, overAvailable } from '../../utils/wallets.js';
import { fromDateInput, todayInput } from '../../utils/vnDate.js';
import Modal from '../Modal/Modal.jsx';
import Button from '../Button/Button.jsx';
import Alert from '../Alert/Alert.jsx';
import OverAvailableNote from '../OverAvailableNote/OverAvailableNote.jsx';
import TagInput from '../TagInput/TagInput.jsx';
import CategoryMark from '../CategoryMark/CategoryMark.jsx';
import Select from '../Select/Select.jsx';
import Icon from '../Icon.jsx';
import form from '../../pages/transactions/TransactionFormDialog.module.css';
import styles from './QuickAddDialog.module.css';
import DatePicker from '../DatePicker/DatePicker.jsx';

// "Quick add" (the + button or the N key): a short form to add a transaction in a few seconds.
//   1. Template chips: one click saves a transaction dated today.
//   2. One line like "coffee 35k #work" or "salary 15tr yesterday": the app reads the amount, the day, the tags and
//      guesses the category (utils/quickAdd.js). What it understood is shown in the fields below, so it is the preview.
//   3. The fields (amount, category chips, wallet, date, note, tags), which can be changed before saving.
// onSaved() runs after a transaction is created; the app then reloads the page that is open. onClose closes the dialog.
export default function QuickAddDialog({ onSaved, onClose }) {
  const { t, i18n } = useTranslation();
  const { locked, note: lockNote } = useOfflineLock();
  const toast = useToast();
  // The categories and the templates; a failing template list must not stop the user from adding a transaction.
  const { data, loading, error, reload } = useLoad(
    () => Promise.all([getCategories(), getTemplates().catch(() => [])]),
    []
  );
  // Without the debt categories: a debt starts on the Debts page and is paid in the transaction form, which ask for more
  // than this short form does.
  const categories = useMemo(() => (data?.[0] ?? []).filter((category) => category.type !== 'debt'), [data]);
  const [removedTemplates, setRemovedTemplates] = useState([]); // ids deleted in this dialog
  const templates = (data?.[1] ?? []).filter((t) => !removedTemplates.includes(t._id));

  // Tags used before, for the suggestions. If they cannot be loaded the box simply has none.
  const { data: knownTags } = useLoad(() => getTags().catch(() => []), []);
  // The wallets. If they cannot be loaded the picker is left out, and the server uses the default wallet.
  const { data: walletData } = useLoad(() => getWallets().catch(() => []), []);
  const wallets = activeWallets(walletData ?? []);

  const [smart, setSmart] = useState('');
  // What the user typed into a field by hand. A field in here is no longer filled from the text line.
  const [manual, setManual] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const language = i18n.resolvedLanguage;
  const parsed = useMemo(() => parseQuickAdd(smart, { categories, language }), [smart, categories, language]);

  // Each field: the user's own value if there is one, else what the line says, else the default.
  const amount = manual.amount ?? (parsed.amount ? String(parsed.amount) : '');
  const categoryId = manual.categoryId ?? parsed.categoryId ?? '';
  const date = manual.date ?? parsed.date ?? todayInput();
  const note = manual.note ?? parsed.note;
  const tags = manual.tags ?? parsed.tags;
  const walletId = manual.walletId ?? defaultWalletId(wallets);
  const wallet = wallets.find((option) => option._id === walletId);

  const selectedCategory = categories.find((c) => c._id === categoryId);
  const tone = selectedCategory?.type ?? 'expense'; // the amount takes the color of the type

  function setField(field, value) {
    setManual((current) => ({ ...current, [field]: value }));
  }

  function changeSmart(event) {
    const value = event.target.value;
    setSmart(value);
    // Emptying the line starts again: the fields go back to their defaults
    if (!value.trim()) setManual({});
  }

  // VND has no decimals: keep only the digits (the box shows them with dots: 185.000).
  function changeAmount(event) {
    setField('amount', event.target.value.replace(/\D/g, '').slice(0, 12));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Basic checks first; the server validates again.
    if (!Number(amount)) return setFormError(t('form.enterAmount'));
    if (!categoryId) return setFormError(t('form.chooseCategory'));
    if (!date) return setFormError(t('form.pickDate'));

    setFormError('');
    setSaving(true);
    try {
      await createTransaction({
        categoryId,
        amount: Number(amount),
        note: note.trim(),
        tags,
        date: fromDateInput(date),
        ...(walletId ? { walletId } : {}),
      });
      toast.success(t('transactions.added'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  }

  // One click on a template: save it as a transaction dated today
  async function useTemplate(template) {
    setSaving(true);
    try {
      await createTransaction({
        categoryId: template.category._id,
        amount: template.amount,
        note: template.note,
        date: fromDateInput(todayInput()),
        ...(walletId ? { walletId } : {}),
      });
      toast.success(t('quickAdd.templateUsed', { name: template.name }));
      // One click leaves no time to warn before, so it is said after
      const result = template.category.type === 'expense' ? overAvailable(wallet, template.amount) : null;
      if (result) {
        toast.warning(t('wallets.over.after', { wallet: wallet.name, available: formatVnd(-result.over) }), { duration: 6000 });
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  }

  async function removeTemplate(template) {
    try {
      await deleteTemplate(template._id);
      setRemovedTemplates((ids) => [...ids, template._id]);
      toast.success(t('quickAdd.templateDeleted', { name: template.name }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  function renderCategories() {
    if (loading) return <p className={form.hint}>{t('categories.loading')}</p>;
    if (error) {
      return (
        <p className={form.hint}>
          {error}{' '}
          <button type="button" className={styles.linkButton} onClick={reload}>
            {t('common.tryAgain')}
          </button>
        </p>
      );
    }
    if (categories.length === 0) {
      return (
        <p className={form.hint}>
          <Trans i18nKey="quickAdd.noCategories" components={{ a: <Link to="/categories" onClick={onClose} /> }} />
        </p>
      );
    }

    return ['expense', 'income'].map((type) => {
      const group = categories.filter((c) => c.type === type);
      if (group.length === 0) return null;
      return (
        <div key={type} className={styles.group}>
          <span className={styles.groupLabel}>{t(`common.${type}`)}</span>
          <div className={form.categoryPicker}>
            {group.map((c) => {
              const selected = c._id === categoryId;
              return (
                <button
                  key={c._id}
                  type="button"
                  className={`${form.chip} ${selected ? form.chipSelected : ''}`}
                  style={{ '--tone': c.color }}
                  aria-pressed={selected}
                  disabled={saving}
                  onClick={() => setField('categoryId', c._id)}
                >
                  {selected ? (
                    <Icon name="check" size={14} />
                  ) : (
                    <CategoryMark category={c} />
                  )}
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      );
    });
  }

  return (
    <Modal title={t('quickAdd.title')} onClose={onClose} busy={saving}>
      <form className={form.form} onSubmit={handleSubmit} noValidate>
        {templates.length > 0 && (
          <section className={styles.templates} aria-label={t('quickAdd.templates')}>
            <span className={form.label}>{t('quickAdd.templatesHint')}</span>
            <ul className={styles.templateList}>
              {templates.map((template) => (
                <li key={template._id} className={styles.template} style={{ '--tone': template.category.color }}>
                  <button
                    type="button"
                    className={styles.templateUse}
                    disabled={saving || locked}
                    title={lockNote}
                    onClick={() => useTemplate(template)}
                  >
                    <CategoryMark category={template.category} />
                    <span className={styles.templateName}>{template.name}</span>
                    <span className={styles.templateAmount}>{formatVnd(template.amount)}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.templateRemove}
                    aria-label={t('quickAdd.deleteTemplate', { name: template.name })}
                    disabled={saving || locked}
                    title={lockNote}
                    onClick={() => removeTemplate(template)}
                  >
                    <Icon name="x" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={form.field}>
          <label className={form.label} htmlFor="quick-text">
            {t('quickAdd.text')}
          </label>
          <input
            id="quick-text"
            className={form.input}
            autoComplete="off"
            placeholder={t('quickAdd.placeholder')}
            data-autofocus
            value={smart}
            onChange={changeSmart}
            disabled={saving}
          />
          {smart.trim() && (
            <p className={styles.understood} role="status">
              {parsed.amount
                ? t('quickAdd.filled')
                : t('quickAdd.noAmount')}
            </p>
          )}
        </div>

        <div className={form.field}>
          <label className={form.label} htmlFor="quick-amount">
            {t('common.amount')}
          </label>
          <div className={form.amountBox}>
            <input
              id="quick-amount"
              className={`${form.amountInput} ${form[tone]}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={amount ? formatNumber(Number(amount)) : ''}
              onChange={changeAmount}
              disabled={saving}
            />
            <span>{vndSymbol()}</span>
          </div>
          <OverAvailableNote wallet={wallet} amount={selectedCategory?.type === 'expense' ? Number(amount) : 0} />
        </div>

        <fieldset className={form.fieldset}>
          <legend className={form.label}>{t('common.category')}</legend>
          {renderCategories()}
        </fieldset>

        {wallets.length > 0 && (
          <div className={form.field}>
            <label className={form.label} htmlFor="quick-wallet">
              {t('wallets.wallet')}
            </label>
            <Select
              id="quick-wallet"
              value={walletId}
              options={wallets.map((wallet) => ({ value: wallet._id, label: wallet.name }))}
              onChange={(value) => setField('walletId', value)}
              disabled={saving}
            />
          </div>
        )}

        <div className={form.row}>
          <div className={form.field}>
            <label className={form.label} htmlFor="quick-date">
              {t('common.date')}
            </label>
            <DatePicker
              id="quick-date"
              value={date}
              onChange={(day) => setField('date', day)}
              disabled={saving}
            />
          </div>
          <div className={form.field}>
            <label className={form.label} htmlFor="quick-note">
              {t('common.note')}
            </label>
            <input
              id="quick-note"
              className={form.input}
              autoComplete="off"
              placeholder={t('common.optional')}
              maxLength={200}
              value={note}
              onChange={(event) => setField('note', event.target.value)}
              disabled={saving}
            />
          </div>
        </div>

        <div className={form.field}>
          <label className={form.label} htmlFor="quick-tags">
            {t('common.tags')}
          </label>
          <TagInput
            id="quick-tags"
            value={tags}
            onChange={(next) => setField('tags', next)}
            suggestions={knownTags ?? []}
            disabled={saving}
          />
        </div>

        {formError && <Alert>{formError}</Alert>}

        <div className={form.actions}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button needsNetwork type="submit" disabled={saving || loading}>
            {saving ? t('common.saving') : t('transactions.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
