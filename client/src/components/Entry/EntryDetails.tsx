import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import AmountField from '../Form/AmountField.tsx';
import DebtCategoryField from '../Form/DebtCategoryField.tsx';
import FieldRow from '../Form/FieldRow.tsx';
import Hint from '../Form/Hint.tsx';
import MoreDetails from '../Form/MoreDetails.tsx';
import NoteField from '../Form/NoteField.tsx';
import SelectField from '../Form/SelectField.tsx';
import TextField from '../TextField/TextField.tsx';
import styles from './Entry.module.css';
import { isLoan, isMoneyIn, isPayment, isUsual } from './entryKinds.ts';
import KindSwitch from './KindSwitch.tsx';
import TagsField from './TagsField.tsx';
import TemplateChips from './TemplateChips.tsx';
import { MAX_TEMPLATE_NAME } from './useAfterwards.ts';
import type { Entry } from './useEntry.ts';

function RepeatField({ entry: { fields, change, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  const options = [
    { value: '' as const, label: t('entry.repeat.never') },
    { value: 'weekly' as const, label: t('entry.repeat.weekly') },
    { value: 'monthly' as const, label: t('entry.repeat.monthly') },
  ];
  return <SelectField label={t('entry.repeat.label')} value={fields.repeat} options={options} onChange={(repeat) => change({ repeat })} disabled={saving} />;
}

// Keeps the category, the amount and the note as a chip for the next time. The name can stay empty.
function TemplateField({ entry: { fields, change, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  return (
    <div className={styles.template}>
      <label>
        <input type="checkbox" checked={fields.saveTemplate} disabled={saving} onChange={(event) => change({ saveTemplate: event.target.checked })} />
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
          disabled={saving}
          onChange={(event) => change({ templateName: event.target.value })}
        />
      )}
    </div>
  );
}

// Interest is never part of a payment: it becomes an expense or an income of its own. Its category is only asked when there is some.
function InterestFields({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, change, interestCategories, saving } = entry;
  const isIn = isMoneyIn(fields.kind);
  return (
    <>
      <AmountField
        name="interest"
        label={t(isIn ? 'debts.payment.interestReceived' : 'debts.payment.interestPaid')}
        value={fields.interest}
        disabled={saving}
        onChange={(interest) => change({ interest })}
      >
        <Hint>{t(isIn ? 'debts.payment.interestReceivedHint' : 'debts.payment.interestPaidHint')}</Hint>
      </AmountField>
      {Number(fields.interest) > 0 && interestCategories.length > 0 && (
        <SelectField
          label={t('debts.payment.interestCategory')}
          value={fields.interestCategoryId}
          options={interestCategories.map(({ _id, name }) => ({ value: _id, label: name }))}
          onChange={(interestCategoryId) => change({ interestCategoryId })}
          disabled={saving}
        />
      )}
    </>
  );
}

function detailsOf(entry: Entry): ReactNode {
  const { fields, own, data, change, saving } = entry;
  const { kind, tags, note } = fields;
  if (kind === 'deposit' || kind === 'withdraw') return <NoteField value={note} onChange={(text) => change({ note: text })} disabled={saving} />;
  const tagsField = <TagsField value={tags} onChange={(next) => change({ tags: next })} suggestions={data.knownTags} disabled={saving} />;
  if (!isUsual(kind)) {
    if (isLoan(kind) && !own && entry.categories.length < 2) return null;
    return (
      <>
        {isPayment(kind) && !own && <InterestFields entry={entry} />}
        <DebtCategoryField
          categories={entry.categories}
          value={fields.categoryId}
          onChange={(categoryId) => change({ categoryId })}
          disabled={saving}
        />
        {!(isLoan(kind) && !own) && tagsField}
      </>
    );
  }
  return (
    <>
      {own ? <KindSwitch entry={entry} /> : <TemplateChips entry={entry} />}
      {own ? (
        tagsField
      ) : (
        <FieldRow>
          {tagsField}
          <RepeatField entry={entry} />
        </FieldRow>
      )}
      <TemplateField entry={entry} />
    </>
  );
}

// What is not needed every day stays folded. It is open when there is something in it already.
export default function EntryDetails({ entry }: { entry: Entry }) {
  const details = detailsOf(entry);
  if (!details) return null;
  return <MoreDetails open={entry.fields.tags.length > 0}>{details}</MoreDetails>;
}
