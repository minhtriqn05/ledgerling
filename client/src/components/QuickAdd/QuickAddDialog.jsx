import { useTranslation } from 'react-i18next';
import { createTransaction } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useSave } from '../../hooks/useSave.js';
import { fromDateInput } from '../../utils/vnDate.js';
import FormDialog from '../Form/FormDialog.jsx';
import TextField from '../TextField/TextField.jsx';
import QuickFields from './QuickFields.jsx';
import TemplateChips from './TemplateChips.jsx';
import { useQuickAddData } from './useQuickAddData.js';
import { useQuickFields } from './useQuickFields.js';
import styles from './QuickAddDialog.module.css';

// "Quick add" (the + button or the N key): a short form to add a transaction in a few seconds.
//   1. Template chips: one click saves a transaction dated today.
//   2. One line like "coffee 35k #work" or "salary 15tr yesterday": the app reads the amount, the day, the tags and
//      guesses the category (utils/quickAdd.js). What it understood is shown in the fields below, so it is the preview.
//      The rest of the line becomes the note, so the line is not longer than a note can be.
//   3. The fields (amount, category chips, wallet, date, note, tags), which can be changed before saving.
// onSaved() runs after a transaction is created; the app then reloads the page that is open. onClose closes the dialog.
export default function QuickAddDialog({ onSaved, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const data = useQuickAddData();
  const { text, changeText, foundAmount, fields, wallet, change } = useQuickFields(data);
  const finish = () => {
    onSaved();
    onClose();
  };
  const form = useSave(finish);
  // A click on a template saves without the form, so a message about a wrong field stays where it is
  const template = useSave(finish);
  const saving = form.saving || template.saving;

  function handleSubmit() {
    const { categoryId, amount, note, tags, date, walletId } = fields;
    // Basic checks first; the server validates again.
    if (!Number(amount)) return form.setError(t('form.enterAmount'));
    if (!categoryId) return form.setError(t('form.chooseCategory'));

    form.save(async () => {
      await createTransaction({
        categoryId,
        amount: Number(amount),
        note: note.trim(),
        tags,
        date: fromDateInput(date),
        ...(walletId ? { walletId } : {}),
      });
      toast.success(t('transactions.added'));
    });
  }

  return (
    <FormDialog
      title={t('quickAdd.title')}
      saving={saving}
      error={form.error}
      submitLabel={t('transactions.save')}
      canSubmit={!data.loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TemplateChips templates={data.templates} wallet={wallet} saving={saving} save={template.save} onDeleted={data.dropTemplate} />

      <TextField
        id="quick-text"
        label={t('quickAdd.text')}
        autoComplete="off"
        placeholder={t('quickAdd.placeholder')}
        maxLength={200}
        data-autofocus
        value={text}
        onChange={(event) => changeText(event.target.value)}
        disabled={saving}
      >
        {text.trim() && (
          <p className={styles.understood} role="status">
            {foundAmount ? t('quickAdd.filled') : t('quickAdd.noAmount')}
          </p>
        )}
      </TextField>

      <QuickFields data={data} fields={fields} change={change} wallet={wallet} saving={saving} onClose={onClose} />
    </FormDialog>
  );
}
