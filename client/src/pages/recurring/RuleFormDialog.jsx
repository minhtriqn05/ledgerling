import { useTranslation } from 'react-i18next';
import AmountField from '../../components/Form/AmountField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FieldRow from '../../components/Form/FieldRow.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import NoteField from '../../components/Form/NoteField.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import CategoriesOfType from '../transactions/CategoriesOfType.jsx';
import TypeSwitch from '../transactions/TypeSwitch.jsx';
import { useRuleForm } from './useRuleForm.js';

// "Add rule" dialog, or "Edit rule" when `rule` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// categories: all the user's categories. onSaved(rule) receives the rule returned by the API.
export default function RuleFormDialog({ rule, categories, onSaved, onClose }) {
  const { t } = useTranslation();
  const { fields, change, submit, saving, error } = useRuleForm({ rule, onSaved });
  const { type, amount, categoryId, frequency, startDate, endDate, note } = fields;
  const frequencies = [
    { value: 'monthly', label: t('recurring.monthly') },
    { value: 'weekly', label: t('recurring.weekly') },
  ];
  // The last two characters of "2026-10-31" are the day
  const runsOnLastDay = frequency === 'monthly' && Number(startDate.slice(8)) > 28;

  return (
    <FormDialog
      title={rule ? t('recurring.edit') : t('recurring.add')}
      saving={saving}
      error={error}
      submitLabel={rule ? t('common.saveChanges') : t('recurring.save')}
      onSubmit={submit}
      onClose={onClose}
    >
      <TypeSwitch value={type} onChange={(next) => change({ type: next, categoryId: '' })} disabled={saving} />

      <AmountField
        id="rule-amount"
        label={t('common.amount')}
        tone={type}
        data-autofocus
        value={amount}
        onChange={(digits) => change({ amount: digits })}
      />

      <FieldGroup label={t('common.category')}>
        <CategoriesOfType
          type={type}
          categories={categories}
          selectedId={categoryId}
          onSelect={(id) => change({ categoryId: id })}
          disabled={saving}
        />
      </FieldGroup>

      <FieldGroup label={t('recurring.frequency')}>
        <SegmentedControl
          block
          label={t('recurring.frequency')}
          options={frequencies}
          value={frequency}
          onChange={(next) => change({ frequency: next })}
          disabled={saving}
        />
      </FieldGroup>

      <FieldRow>
        <DateField id="rule-start" label={t('recurring.startDate')} value={startDate} onChange={(day) => change({ startDate: day })} />
        <DateField id="rule-end" label={t('recurring.endDate')} clearable value={endDate} onChange={(day) => change({ endDate: day })} />
      </FieldRow>
      {runsOnLastDay && <Hint>{t('recurring.lastDayHint')}</Hint>}

      <NoteField id="rule-note" value={note} onChange={(text) => change({ note: text })} />
      {rule && <Hint>{t('recurring.editHint')}</Hint>}
    </FormDialog>
  );
}
