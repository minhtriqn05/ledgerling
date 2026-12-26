import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import { newTransaction } from '../../data/transactions.js';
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
// The transaction is on the page behind as soon as it is saved, before the API answers. onClose closes the dialog.
export default function QuickAddDialog({ onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const data = useQuickAddData();
  const { text, changeText, foundAmount, fields, wallet, change } = useQuickFields(data);
  const { saving, away, save } = useSave(onClose);
  const category = data.categories.find(({ _id }) => _id === fields.categoryId);
  const problems = {
    amount: Number(fields.amount) ? '' : t('form.enterAmount'),
    categoryId: category ? '' : t('form.chooseCategory'),
  };

  function handleSubmit() {
    const { amount, note, tags, date } = fields;
    const { send, show } = newTransaction({
      category, wallet, amount: Number(amount), note: note.trim(), tags, date: fromDateInput(date),
    });
    save(async () => {
      await send();
      toast.success(t('transactions.added'));
    }, show);
  }

  return (
    <FormDialog
      title={t('quickAdd.title')}
      saving={saving}
      away={away}
      problems={problems}
      submitLabel={t('transactions.save')}
      canSubmit={!data.loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TemplateChips templates={data.templates} wallet={wallet} saving={saving} save={save} />

      <TextField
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
