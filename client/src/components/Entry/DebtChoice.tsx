import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { formatVnd } from '../../utils/format.ts';
import FieldGroup from '../Form/FieldGroup.tsx';
import Hint from '../Form/Hint.tsx';
import RetryHint from '../Form/RetryHint.tsx';
import PersonMark from '../PersonMark/PersonMark.tsx';
import styles from './Entry.module.css';
import type { Entry } from './useEntry.ts';

function DebtTile({ debt, chosen, disabled, onChoose }: { debt: Debt; chosen: boolean; disabled: boolean; onChoose: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className={styles.debt} aria-pressed={chosen} disabled={disabled} onClick={onChoose}>
      <PersonMark name={debt.person} size={34} />
      <b>{debt.person}</b>
      <small>{t('entry.debtLeft', { amount: formatVnd(debt.remaining) })}</small>
    </button>
  );
}

// Which debt a payment is for
export default function DebtChoice({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, debts, data, change, saving } = entry;
  const { loading, error, reload } = data.debts;
  const kind = fields.kind as 'repay' | 'collect';
  const nothing = loading ? <Hint>{t('transactions.debt.loading')}</Hint> : <Hint>{t(`entry.noDebts.${kind}`)}</Hint>;

  return (
    <FieldGroup name="debtId" label={t(`entry.whichDebt.${kind}`)}>
      {debts.length > 0 ? (
        <div className={styles.debts}>
          {debts.map((debt) => (
            <DebtTile key={debt._id} debt={debt} chosen={debt._id === fields.debtId} disabled={saving} onChoose={() => change({ debtId: debt._id, walletId: undefined })} />
          ))}
        </div>
      ) : error ? (
        <RetryHint onRetry={reload}>{t('transactions.debt.loadFailed')}</RetryHint>
      ) : (
        nothing
      )}
    </FieldGroup>
  );
}
