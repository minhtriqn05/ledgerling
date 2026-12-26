import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { deleteTemplate } from '../../api/templates.js';
import { useToast } from '../../context/ToastContext.jsx';
import { takeFrom } from '../../data/patch.js';
import { newTransaction } from '../../data/transactions.js';
import { useOfflineLock } from '../../hooks/useOnline.js';
import { formatVnd } from '../../utils/format.js';
import { fromDateInput, todayInput } from '../../utils/vnDate.js';
import { overAvailable } from '../../utils/wallets.js';
import CategoryMark from '../CategoryMark/CategoryMark.jsx';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx';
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

// "Delete this template?": the x is next to a button that saves with one press
function DeleteTemplateDialog({ template, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { _id, name, amount } = template;

  return (
    <ConfirmDialog
      title={t('quickAdd.deleteQuestion')}
      name={name}
      details={formatVnd(amount)}
      text={t('quickAdd.deleteText')}
      action={() => deleteTemplate(_id)}
      show={() => takeFrom(['templates'], _id)}
      onDone={() => {
        toast.success(t('quickAdd.templateDeleted', { name }));
        onClose();
      }}
      onClose={onClose}
    />
  );
}

// The templates on top of Quick add: one click on a chip saves a transaction dated today, in the wallet of the form.
// save comes from useSave and closes the dialog. saving locks the chips while the dialog saves anything.
export default function TemplateChips({ templates, wallet, saving, save }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [asked, setAsked] = useState(null); // the template of the question

  function addTransaction({ name, amount, note, category }) {
    // One click leaves no time to warn before, so it is said after
    const result = category.type === 'expense' ? overAvailable(wallet, amount) : null;
    const { send, show } = newTransaction({ category, wallet, amount, note, date: fromDateInput(todayInput()) });
    save(async () => {
      await send();
      toast.success(t('quickAdd.templateUsed', { name }));
      if (!result) return;
      toast.warning(t('wallets.over.after', { wallet: wallet.name, available: formatVnd(-result.over) }), { duration: 6000 });
    }, show);
  }

  return (
    <>
      {templates.length > 0 && (
        <section className={styles.templates} aria-label={t('quickAdd.templates')}>
          <span className={styles.title}>{t('quickAdd.templatesHint')}</span>
          <ul className={styles.list}>
            {templates.map((template) => (
              <TemplateChip
                key={template._id}
                template={template}
                saving={saving}
                onUse={() => addTransaction(template)}
                onDelete={() => setAsked(template)}
              />
            ))}
          </ul>
        </section>
      )}
      <AnimatePresence>{asked && <DeleteTemplateDialog template={asked} onClose={() => setAsked(null)} />}</AnimatePresence>
    </>
  );
}
