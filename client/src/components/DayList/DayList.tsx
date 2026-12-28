import { useTranslation } from 'react-i18next';
import { transactionsWith } from '../../data/queries.ts';
import { stableKey } from '../../data/patch.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useSettled } from '../../hooks/useSettled.ts';
import type { Row } from '../../outbox/entry.ts';
import { formatVnd } from '../../utils/format.ts';
import { amountTone, formatTransactionAmount } from '../../utils/transactionKinds.ts';
import { transactionTitle } from '../../utils/transactionNames.ts';
import { formatDayTitle, todayInput } from '../../utils/vnDate.ts';
import { useAppOutlet } from '../AppLayout/appOutlet.ts';
import Button from '../Button/Button.tsx';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import LoadingState from '../LoadingState/LoadingState.tsx';
import styles from './DayList.module.css';

// The API gives at most this many transactions at once. The Transactions page has the rest of a busier day.
const LIMIT = 100;

// amount: what the day spent. In its list every line went out, so only money that came in has a sign.
function Line({ transaction, signed }: { transaction: Row; signed: boolean }) {
  const { t } = useTranslation();
  const { openDetails } = useAppOutlet();
  const amount = formatTransactionAmount(transaction);
  return (
    <li>
      <button type="button" aria-haspopup="dialog" onClick={() => openDetails(transaction)}>
        <CategoryMark category={transaction.category} size={34} />
        <span>{transactionTitle(t, transaction)}</span>
        <b data-tone={amountTone(transaction)}>{signed || amountTone(transaction) === 'income' ? amount : amount.replace('−', '')}</b>
      </button>
    </li>
  );
}

function Lines({ rows, signed = false }: { rows: Row[]; signed?: boolean }) {
  return (
    <ul>
      {rows.map((transaction) => (
        <Line key={stableKey(transaction)} transaction={transaction} signed={signed} />
      ))}
    </ul>
  );
}

// The expenses a day is made of, and below them its other transactions (income and debts), which are in no expense total
function DayRows({ day, enabled }: { day: string; enabled: boolean }) {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useAnswer(transactionsWith({ from: day, to: day, limit: LIMIT }), { enabled });
  if (error) {
    return (
      <div className={styles.failed}>
        <p>{t('dashboard.dayFailed')}</p>
        <Button size="sm" variant="secondary" onClick={() => void reload()}>
          {t('common.tryAgain')}
        </Button>
      </div>
    );
  }
  if (loading || !data) return <LoadingState skeleton="rows" count={2} height="46px">{t('dashboard.dayLoading')}</LoadingState>;

  const spent = data.items.filter((transaction) => transaction.type === 'expense');
  const others = data.items.filter((transaction) => transaction.type !== 'expense');
  return (
    <>
      {spent.length > 0 ? <Lines rows={spent} /> : <p>{t(day > todayInput() ? 'dashboard.dayAhead' : 'dashboard.dayEmpty')}</p>}
      {others.length > 0 && (
        <>
          <h4>{t('dashboard.dayOthers')}</h4>
          <Lines rows={others} signed />
        </>
      )}
    </>
  );
}

interface DayListProps {
  day: string;
  waiting?: boolean; // the chart next to the list has no numbers yet: which day it is about is not known
  total?: number; // the day is named above the list, with this amount. Without it a chart next to the list says both.
}

// The transactions of the day that is chosen in a chart or in a calendar. A press on one shows its details.
export default function DayList({ day, waiting = false, total }: DayListProps) {
  const settled = useSettled(day);
  const { t } = useTranslation();
  const hasTotal = total !== undefined;
  return (
    <section className={styles.day} data-plain={!hasTotal || undefined} aria-label={t('dashboard.dayList', { day: formatDayTitle(day) })} data-testid="day-list" data-day={settled} tabIndex={0}>
      {hasTotal && (
        <>
          <h3>{formatDayTitle(day)}</h3>
          <strong data-testid="day-total">{formatVnd(total)}</strong>
        </>
      )}
      <DayRows day={settled} enabled={!waiting} />
    </section>
  );
}
