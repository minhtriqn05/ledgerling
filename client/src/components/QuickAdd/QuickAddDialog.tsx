import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.tsx';
import { useSave } from '../../hooks/useSave.ts';
import { addedQuickly } from '../../outbox/actions.ts';
import { fromDateInput } from '../../utils/vnDate.ts';
import DemoHint from '../DemoHint/DemoHint.tsx';
import FormDialog from '../Form/FormDialog.tsx';
import TextField from '../TextField/TextField.tsx';
import QuickFields from './QuickFields.tsx';
import TemplateChips from './TemplateChips.tsx';
import { useQuickAddData } from './useQuickAddData.ts';
import { useQuickFields } from './useQuickFields.ts';
import styles from './QuickAddDialog.module.css';

// "Quick add" (the + button or the N key): a short form to add a transaction in a few seconds.
//   1. Template chips: one click saves a transaction dated today.
//   2. One line like "coffee 35k #work" or "salary 15tr yesterday": the app reads the amount, the day, the tags and
//      guesses the category (utils/quickAdd.ts). What it understood is shown in the fields below, so it is the preview.
//      The rest of the line becomes the note, so the line is not longer than a note can be.
//   3. The fields (amount, category chips, wallet, date, note, tags), which can be changed before saving.
// The transaction is on the page behind as soon as it is saved, before the API answers. onClose closes the dialog.
// line: what stands in the line from the start, when it was typed somewhere else (the command palette).
export default function QuickAddDialog({ line = '', onClose }: { line?: string; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const data = useQuickAddData();
  const { saving, away, save } = useSave(onClose);
  const { text, changeText, foundAmount, fields, wallet, change } = useQuickFields(data, line, saving);
  const category = data.categories.find(({ _id }) => _id === fields.categoryId);
  const problems = {
    amount: Number(fields.amount) ? '' : t('form.enterAmount'),
    categoryId: category ? '' : t('form.chooseCategory'),
  };

  function handleSubmit() {
    const { amount, note, tags, date } = fields;
    // The form is not sent while a category is missing (problems above)
    const { send, show } = addedQuickly({
      category: category!, wallet, amount: Number(amount), note: note.trim(), tags, date: fromDateInput(date),
    });
    save(async () => {
      const { waiting } = await send();
      toast.success(t(waiting ? 'outbox.kept' : 'transactions.added'));
    }, show);
  }

  return (
    <FormDialog
      title={t('quickAdd.title')}
      saving={saving}
      away={away}
      needsNetwork={false}
      problems={problems}
      submitLabel={t('transactions.save')}
      canSubmit={!data.loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <DemoHint />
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
