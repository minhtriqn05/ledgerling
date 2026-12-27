import { useTranslation } from 'react-i18next';
import Hint from '../../components/Form/Hint.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import { MAX_TEMPLATE_NAME, type TransactionFields } from './useTransactionForm.ts';
import styles from './TransactionFormDialog.module.css';

interface TemplateFieldProps {
  fields: TransactionFields;
  change: (changes: Partial<TransactionFields>) => void;
  disabled: boolean;
}

// "Save as template": also keeps the category, the amount and the note as a chip of Quick add. The name can stay empty.
// fields and change: see useTransactionForm.
export default function TemplateField({ fields, change, disabled }: TemplateFieldProps) {
  const { t } = useTranslation();

  return (
    <div className={styles.template}>
      <label className={styles.checkLabel}>
        <input
          type="checkbox"
          checked={fields.saveTemplate}
          disabled={disabled}
          onChange={(event) => change({ saveTemplate: event.target.checked })}
        />
        {t('transactions.saveAsTemplate')}
      </label>
      {fields.saveTemplate && (
        <TextField
          label={t('transactions.templateName')}
          hideLabel
          autoComplete="off"
          placeholder={t('transactions.templatePlaceholder')}
          maxLength={MAX_TEMPLATE_NAME}
          value={fields.templateName}
          disabled={disabled}
          onChange={(event) => change({ templateName: event.target.value })}
        >
          <Hint>{t('transactions.templateHint')}</Hint>
        </TextField>
      )}
    </div>
  );
}
