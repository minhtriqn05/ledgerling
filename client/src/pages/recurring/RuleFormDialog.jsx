import { useTranslation } from 'react-i18next';
import AmountField from '../../components/Form/AmountField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FieldRow from '../../components/Form/FieldRow.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import NoteField from '../../components/Form/NoteField.jsx';
import WalletField from '../../components/Form/WalletField.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import { activeWallets } from '../../utils/wallets.js';
import CategoriesOfType from '../transactions/CategoriesOfType.jsx';
import TypeSwitch from '../transactions/TypeSwitch.jsx';
import { useRuleForm } from './useRuleForm.js';

// The first and the last day of the rule. The last two characters of "2026-10-31" are the day.
function DayFields({ fields: { frequency, startDate, endDate }, change }) {
  const { t } = useTranslation();
  const runsOnLastDay = frequency === 'monthly' && Number(startDate.slice(8)) > 28;
  return (
    <>
      <FieldRow>
        <DateField label={t('recurring.startDate')} value={startDate} onChange={(day) => change({ startDate: day })} />
        <DateField
          name="endDate"
          label={t('recurring.endDate')}
          clearable
          value={endDate}
          onChange={(day) => change({ endDate: day })}
        />
      </FieldRow>
      {runsOnLastDay && <Hint>{t('recurring.lastDayHint')}</Hint>}
    </>
  );
}

// "Add rule" dialog, or "Edit rule" when `rule` is given.
// The page mounts it only while it is open, so the fields start from the props each time.
// categories: what useAnswer gives for all of them. wallets: all the user's wallets; while there are none the picker is left
// out and the server uses the default wallet. onSaved(rule) receives the rule returned by the API.
export default function RuleFormDialog({ rule, categories, wallets = [], onSaved, onClose }) {
  const { t } = useTranslation();
  const { fields, change, problems, submit, saving, away } = useRuleForm({ rule, categories, wallets, onSaved });
  const { type, amount, categoryId, walletId, frequency, note } = fields;
  const frequencies = [
    { value: 'monthly', label: t('recurring.monthly') },
    { value: 'weekly', label: t('recurring.weekly') },
  ];

  return (
    <FormDialog
      title={rule ? t('recurring.edit') : t('recurring.add')}
      saving={saving}
      away={away}
      problems={problems}
      submitLabel={rule ? t('common.saveChanges') : t('recurring.save')}
      onSubmit={submit}
      onClose={onClose}
    >
      <TypeSwitch value={type} onChange={(next) => change({ type: next, categoryId: '' })} disabled={saving} />

      <AmountField
        name="amount"
        label={t('common.amount')}
        tone={type}
        data-autofocus
        value={amount}
        onChange={(digits) => change({ amount: digits })}
      />

      <FieldGroup name="categoryId" label={t('common.category')}>
        <CategoriesOfType
          type={type}
          categories={categories}
          selectedId={categoryId}
          onSelect={(id) => change({ categoryId: id })}
          disabled={saving}
        />
      </FieldGroup>

      <WalletField
        label={t('wallets.wallet')}
        wallets={activeWallets(wallets)}
        value={walletId}
        onChange={(id) => change({ walletId: id })}
        disabled={saving}
      />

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

      <DayFields fields={fields} change={change} />

      <NoteField value={note} onChange={(text) => change({ note: text })} />
      {rule && <Hint>{t('recurring.editHint')}</Hint>}
    </FormDialog>
  );
}
