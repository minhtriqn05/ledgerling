import { useTranslation } from 'react-i18next';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { totalOf, type SpendingBar } from '../../utils/spendingBars.ts';
import styles from './SpendingHead.module.css';

export type SpendingKind = 'day' | 'month';

// The column that is read, over the chart: its name, what went out, and the two parts of it. So the chart needs no axis.
function Reading({ bar }: { bar: SpendingBar }) {
  const { t } = useTranslation();
  return (
    <div className={styles.reading} aria-live="polite">
      <p>{bar.name}</p>
      <strong data-testid="spending-total">{bar.ahead ? t('dashboard.notYet') : formatVnd(totalOf(bar))}</strong>
      <div className={styles.parts}>
        <span>
          {t('dashboard.spentPart')} <b data-testid="spending-actual">{formatVnd(bar.actual)}</b>
        </span>
        <span>
          {t('transactions.label.saving')} <b data-testid="spending-saving">{formatVnd(bar.saving)}</b>
        </span>
      </div>
    </div>
  );
}

function Average({ kind, amount }: { kind: SpendingKind; amount: number }) {
  const { t } = useTranslation();
  return (
    <p className={styles.average}>
      {t('dashboard.average')}{' '}
      <b>
        {formatCompact(amount)}
        <span> {t(kind === 'day' ? 'dashboard.eachDay' : 'dashboard.eachMonth')}</span>
      </b>
    </p>
  );
}

export default function SpendingHead({ bar, kind, average }: { bar: SpendingBar; kind: SpendingKind; average: number }) {
  return (
    <div className={styles.head}>
      <Reading bar={bar} />
      <Average kind={kind} amount={average} />
    </div>
  );
}
