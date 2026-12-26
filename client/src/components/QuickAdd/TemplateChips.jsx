import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { deleteTemplate } from '../../api/templates.js';
import { createTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useOfflineLock } from '../../hooks/useOnline.js';
import { formatVnd } from '../../utils/format.js';
import { fromDateInput, todayInput } from '../../utils/vnDate.js';
import { overAvailable } from '../../utils/wallets.js';
import CategoryMark from '../CategoryMark/CategoryMark.jsx';
import Icon from '../Icon.jsx';
import styles from './TemplateChips.module.css';

// One chip is two buttons side by side: the name saves, the small x deletes the template
function TemplateChip({ template, saving, onUse, onDelete }) {
  const { t } = useTranslation();
  const { locked, note } = useOfflineLock();
  const { name, amount, category } = template;
  const disabled = saving || locked;

  return (
    <li className={styles.chip} style={{ '--tone': category.color }}>
      <button type="button" className={styles.use} disabled={disabled} title={note} onClick={onUse}>
        <CategoryMark category={category} />
        <span className={styles.name}>{name}</span>
        <span className={styles.amount}>{formatVnd(amount)}</span>
      </button>
      <button
        type="button"
        className={styles.delete}
        aria-label={t('quickAdd.deleteTemplate', { name })}
        disabled={disabled}
        title={note}
        onClick={onDelete}
      >
        <Icon name="x" size={14} />
      </button>
    </li>
  );
}

// The templates on top of Quick add: one click on a chip saves a transaction dated today, in the wallet of the form.
// save comes from useSave and closes the dialog afterwards. saving locks the chips while the dialog saves anything.
// onDeleted(id) runs after the API deleted a template.
export default function TemplateChips({ templates, wallet, saving, save, onDeleted }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [deletingId, setDeletingId] = useState('');
  if (templates.length === 0) return null;

  async function addTransaction({ name, amount, note, category }) {
    await createTransaction({
      categoryId: category._id,
      amount,
      note,
      date: fromDateInput(todayInput()),
      ...(wallet ? { walletId: wallet._id } : {}),
    });
    toast.success(t('quickAdd.templateUsed', { name }));
    // One click leaves no time to warn before, so it is said after
    const result = category.type === 'expense' ? overAvailable(wallet, amount) : null;
    if (result) {
      toast.warning(t('wallets.over.after', { wallet: wallet.name, available: formatVnd(-result.over) }), { duration: 6000 });
    }
  }

  async function removeTemplate({ _id, name }) {
    setDeletingId(_id);
    try {
      await deleteTemplate(_id);
      onDeleted(_id);
      toast.success(t('quickAdd.templateDeleted', { name }));
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeletingId('');
    }
  }

  return (
    <section className={styles.templates} aria-label={t('quickAdd.templates')}>
      <span className={styles.title}>{t('quickAdd.templatesHint')}</span>
      <ul className={styles.list}>
        {templates.map((template) => (
          <TemplateChip
            key={template._id}
            template={template}
            saving={saving || template._id === deletingId}
            onUse={() => save(() => addTransaction(template))}
            onDelete={() => removeTemplate(template)}
          />
        ))}
      </ul>
    </section>
  );
}
