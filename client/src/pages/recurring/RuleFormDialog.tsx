import { useTranslation } from 'react-i18next';
import type { RecurringRule, Wallet } from '../../api/types.ts';
import CategoryPicker from '../../components/Entry/CategoryPicker.tsx';
import BigAmount from '../../components/Form/BigAmount.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoCategories from '../../components/Form/NoCategories.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import WaitForCategories from '../../components/Form/WaitForCategories.tsx';
import WalletField from '../../components/Form/WalletField.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import { activeWallets } from '../../utils/wallets.ts';
import TypeSwitch from './TypeSwitch.tsx';
import { useRuleForm, type RuleFields } from './useRuleForm.ts';
import type { CategoriesAnswer } from './useRules.ts';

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
  onDelete: () => void;
  onClose: () => void;
}

export default function RuleFormDialog({ rule, categories, wallets = [], onSaved, onDelete, onClose }: RuleFormDialogProps) {
  const { t } = useTranslation();
  const { fields, change, problems, submit, saving, away } = useRuleForm({ rule, categories, wallets, onSaved });
  const { type, amount, categoryId, walletId, frequency, note } = fields;
  const ofType = (categories.data ?? []).filter((category) => category.type === type);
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
      submitLabel={t('entry.save')}
      onSubmit={submit}
      onDelete={rule ? onDelete : undefined}
      onClose={onClose}
    >
      <TypeSwitch value={type} onChange={(next) => change({ type: next, categoryId: '' })} disabled={saving} />

      <BigAmount
        name="amount"
        label={t('common.amount')}
        disabled={saving}
        value={amount}
        onChange={(digits) => change({ amount: digits })}
      />

      <WaitForCategories answer={categories}>
        {ofType.length > 0 ? (
          <CategoryPicker categories={ofType} chosen={categoryId} onChoose={(id) => change({ categoryId: id })} disabled={saving} />
        ) : (
          <NoCategories type={type} />
        )}
      </WaitForCategories>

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
