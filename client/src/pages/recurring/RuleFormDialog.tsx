import { useTranslation } from 'react-i18next';
import type { RecurringRule, Wallet } from '../../api/types.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import WalletField from '../../components/Form/WalletField.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import { activeWallets } from '../../utils/wallets.ts';
import CategoriesOfType, { type CategoriesAnswer } from '../transactions/CategoriesOfType.tsx';
import TypeSwitch from '../transactions/TypeSwitch.tsx';
import { useRuleForm, type RuleFields } from './useRuleForm.ts';

interface DayFieldsProps {
  fields: Pick<RuleFields, 'frequency' | 'startDate' | 'endDate'>;
  change: (changes: Partial<RuleFields>) => void;
}

// The first and the last day of the rule. The last two characters of "2026-10-31" are the day.
function DayFields({ fields: { frequency, startDate, endDate }, change }: DayFieldsProps) {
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
interface RuleFormDialogProps {
  rule: RecurringRule | null;
  categories: CategoriesAnswer;
  wallets?: Wallet[];
  onSaved: (rule: RecurringRule) => void;
  onClose: () => void;
}

export default function RuleFormDialog({ rule, categories, wallets = [], onSaved, onClose }: RuleFormDialogProps) {
  const { t } = useTranslation();
  const { fields, change, problems, submit, saving, away } = useRuleForm({ rule, categories, wallets, onSaved });
  const { type, amount, categoryId, walletId, frequency, note } = fields;
  const frequencies = [
    { value: 'monthly' as const, label: t('recurring.monthly') },
    { value: 'weekly' as const, label: t('recurring.weekly') },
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
