import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import AmountField from '../Form/AmountField.jsx';
import CategoryGroups from '../Form/CategoryGroups.jsx';
import DateField from '../Form/DateField.jsx';
import FieldGroup from '../Form/FieldGroup.jsx';
import FieldRow from '../Form/FieldRow.jsx';
import Hint from '../Form/Hint.jsx';
import NoteField from '../Form/NoteField.jsx';
import RetryHint from '../Form/RetryHint.jsx';
import WalletField from '../Form/WalletField.jsx';
import OverAvailableNote from '../OverAvailableNote/OverAvailableNote.jsx';
import TagsField from './TagsField.jsx';

// The category chips, or what stands in their place: loading, failed, or none to choose from
function CategoryChoice({ data, onClose, ...chips }) {
  const { t } = useTranslation();
  if (data.loading) return <Hint>{t('categories.loading')}</Hint>;
  if (data.error) return <RetryHint onRetry={data.reload}>{data.error}</RetryHint>;
  if (data.categories.length === 0) {
    // The dialog lies over every page, so it closes when the link opens another one
    return (
      <Hint>
        <Trans i18nKey="quickAdd.noCategories" components={{ a: <Link to="/categories" onClick={onClose} /> }} />
      </Hint>
    );
  }
  return <CategoryGroups categories={data.categories} {...chips} />;
}

// The fields of Quick add. They show what the app understood of the text line, and can be changed before saving.
// data: what can be chosen (useQuickAddData). fields and change: see useQuickFields. wallet: the chosen one.
export default function QuickFields({ data, fields, change, wallet, saving, onClose }) {
  const { t } = useTranslation();
  const { amount, categoryId, walletId, date, note, tags } = fields;
  // While no category is chosen, nobody knows whether the money comes in or goes out
  const type = data.categories.find((category) => category._id === categoryId)?.type;

  return (
    <>
      <AmountField
        id="quick-amount"
        label={t('common.amount')}
        tone={type ?? 'expense'}
        value={amount}
        onChange={(digits) => change({ amount: digits })}
        disabled={saving}
      >
        <OverAvailableNote wallet={wallet} amount={type === 'expense' ? Number(amount) : 0} />
      </AmountField>

      <FieldGroup label={t('common.category')}>
        <CategoryChoice
          data={data}
          selectedId={categoryId}
          onSelect={(id) => change({ categoryId: id })}
          disabled={saving}
          onClose={onClose}
        />
      </FieldGroup>

      <WalletField
        id="quick-wallet"
        label={t('wallets.wallet')}
        wallets={data.wallets}
        value={walletId}
        onChange={(id) => change({ walletId: id })}
        disabled={saving}
      />

      <FieldRow>
        <DateField id="quick-date" label={t('common.date')} value={date} onChange={(day) => change({ date: day })} disabled={saving} />
        <NoteField id="quick-note" value={note} onChange={(text) => change({ note: text })} disabled={saving} />
      </FieldRow>

      <TagsField
        id="quick-tags"
        value={tags}
        onChange={(next) => change({ tags: next })}
        suggestions={data.knownTags}
        disabled={saving}
      />
    </>
  );
}
