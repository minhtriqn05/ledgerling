import type { ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import AmountField from '../Form/AmountField.tsx';
import CategoryGroups from '../Form/CategoryGroups.tsx';
import DateField from '../Form/DateField.tsx';
import FieldGroup from '../Form/FieldGroup.tsx';
import FieldRow from '../Form/FieldRow.tsx';
import Hint from '../Form/Hint.tsx';
import NoteField from '../Form/NoteField.tsx';
import WaitForCategories from '../Form/WaitForCategories.tsx';
import WalletField from '../Form/WalletField.tsx';
import OverAvailableNote from '../OverAvailableNote/OverAvailableNote.tsx';
import DebtHint from './DebtHint.tsx';
import TagsField from './TagsField.tsx';
import type { useQuickAddData } from './useQuickAddData.ts';
import type { useQuickFields } from './useQuickFields.ts';

type Data = ReturnType<typeof useQuickAddData>;
interface CategoryChoiceProps extends Omit<ComponentProps<typeof CategoryGroups>, 'categories'> {
  data: Data;
  onClose: () => void;
}

// The category chips, or what stands in their place: loading, failed, or none to choose from
function CategoryChoice({ data, onClose, ...chips }: CategoryChoiceProps) {
  if (data.categories.length > 0) return <CategoryGroups categories={data.categories} {...chips} />;
  return (
    <WaitForCategories answer={data}>
      <Hint>
        {/* The dialog lies over every page, so it closes when the link opens another one */}
        <Trans i18nKey="quickAdd.noCategories" components={{ a: <Link to="/categories" onClick={onClose} /> }} />
      </Hint>
    </WaitForCategories>
  );
}

type Filled = ReturnType<typeof useQuickFields>;
interface QuickFieldsProps {
  data: Data;
  fields: Filled['fields'];
  change: Filled['change'];
  wallet: Filled['wallet'];
  saving: boolean;
  onClose: () => void;
}

// The fields of Quick add. They show what the app understood of the text line, and can be changed before saving.
// data: what can be chosen (useQuickAddData). fields and change: see useQuickFields. wallet: the chosen one.
export default function QuickFields({ data, fields, change, wallet, saving, onClose }: QuickFieldsProps) {
  const { t } = useTranslation();
  const { amount, categoryId, walletId, date, note, tags } = fields;
  // While no category is chosen, nobody knows whether the money comes in or goes out
  const type = data.categories.find((category) => category._id === categoryId)?.type;

  return (
    <>
      <AmountField
        name="amount"
        label={t('common.amount')}
        tone={type ?? 'expense'}
        value={amount}
        onChange={(digits) => change({ amount: digits })}
        disabled={saving}
      >
        <OverAvailableNote wallet={wallet} amount={type === 'expense' ? Number(amount) : 0} />
      </AmountField>

      <FieldGroup name="categoryId" label={t('common.category')}>
        <CategoryChoice
          data={data}
          selectedId={categoryId}
          onSelect={(id) => change({ categoryId: id })}
          disabled={saving}
          onClose={onClose}
        />
        <DebtHint note={note} onClose={onClose} />
      </FieldGroup>

      <WalletField
        label={t('wallets.wallet')}
        wallets={data.wallets}
        value={walletId}
        onChange={(id) => change({ walletId: id })}
        disabled={saving}
      />

      <FieldRow>
        <DateField label={t('common.date')} value={date} onChange={(day) => change({ date: day })} disabled={saving} />
        <NoteField value={note} onChange={(text) => change({ note: text })} disabled={saving} />
      </FieldRow>

      <TagsField
        value={tags}
        onChange={(next) => change({ tags: next })}
        suggestions={data.knownTags}
        disabled={saving}
      />
    </>
  );
}
