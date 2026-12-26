import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { deleteTemplate } from '../../api/templates.ts';
import type { Template, Wallet } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { takeFrom } from '../../data/patch.ts';
import { useAddAtOnce } from '../../hooks/useAddAtOnce.ts';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import type { useSave } from '../../hooks/useSave.ts';
import { formatVnd } from '../../utils/format.ts';
import { fromDateInput, todayInput } from '../../utils/vnDate.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.tsx';
import Icon from '../Icon.tsx';
import styles from './TemplateChips.module.css';

interface TemplateChipProps {
  template: Template;
  saving: boolean;
  onUse: () => void;
  onDelete: () => void;
}

// One chip is two buttons side by side: the name saves, the small x deletes the template
function TemplateChip({ template, saving, onUse, onDelete }: TemplateChipProps) {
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
function DeleteTemplateDialog({ template, onClose }: { template: Template; onClose: () => void }) {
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

interface TemplateChipsProps {
  templates: Template[];
  wallet: Wallet | undefined;
  saving: boolean;
  save: ReturnType<typeof useSave>['save'];
}

// The templates on top of Quick add: one click on a chip saves a transaction dated today, in the wallet of the form.
// save comes from useSave and closes the dialog. saving locks the chips while the dialog saves anything.
export default function TemplateChips({ templates, wallet, saving, save }: TemplateChipsProps) {
  const { t } = useTranslation();
  const add = useAddAtOnce(save);
  const [asked, setAsked] = useState<Template | null>(null); // the template of the question

  const addTransaction = ({ name, amount, note, category }: Template) =>
    add({ category, wallet, amount, note, date: fromDateInput(todayInput()) }, t('quickAdd.templateUsed', { name }));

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
