import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { deleteTemplate } from '../../api/templates.ts';
import type { Template } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { takeFrom } from '../../data/patch.ts';
import { useAddAtOnce } from '../../hooks/useAddAtOnce.ts';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import { formatVnd } from '../../utils/format.ts';
import { fromDateInput, todayInput } from '../../utils/vnDate.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.tsx';
import FieldGroup from '../Form/FieldGroup.tsx';
import Icon from '../Icon.tsx';
import styles from './TemplateChips.module.css';
import type { Entry } from './useEntry.ts';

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

  return (
    <li className={styles.chip}>
      <button type="button" className={styles.use} disabled={saving} onClick={onUse}>
        <CategoryMark category={category} size={26} />
        <span className={styles.name}>{name}</span>
        <span className={styles.amount}>{formatVnd(amount)}</span>
      </button>
      <button type="button" className={styles.delete} aria-label={t('entry.deleteTemplate', { name })} disabled={saving || locked} title={note} onClick={onDelete}>
        <Icon name="x" size={15} />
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
      title={t('entry.deleteTemplateQuestion')}
      name={name}
      details={formatVnd(amount)}
      text={t('entry.deleteTemplateText')}
      action={() => deleteTemplate(_id)}
      show={() => takeFrom(['templates'], _id)}
      onDone={() => {
        toast.success(t('entry.templateDeleted', { name }));
        onClose();
      }}
      onClose={onClose}
    />
  );
}

// The templates: one press on a chip saves a transaction of today, in the wallet that is chosen, and closes the sheet
export default function TemplateChips({ entry: { data, wallet, save, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  const add = useAddAtOnce(save);
  const [asked, setAsked] = useState<Template | null>(null); // the template of the question
  if (data.templates.length === 0) return null;

  const addTransaction = ({ name, amount, note, category }: Template) =>
    add({ category, wallet, amount, note, date: fromDateInput(todayInput()) }, t('entry.templateUsed', { name }));

  return (
    <FieldGroup label={t('entry.templates')}>
      <ul className={styles.list}>
        {data.templates.map((template) => (
          <TemplateChip
            key={template._id}
            template={template}
            saving={saving}
            onUse={() => addTransaction(template)}
            onDelete={() => setAsked(template)}
          />
        ))}
      </ul>
      <AnimatePresence>{asked && <DeleteTemplateDialog template={asked} onClose={() => setAsked(null)} />}</AnimatePresence>
    </FieldGroup>
  );
}
