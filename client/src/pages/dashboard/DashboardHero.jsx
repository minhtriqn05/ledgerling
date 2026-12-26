import { useTranslation } from 'react-i18next';
import { formatNumber, formatPercent } from '../../utils/format.js';
import { currentMonth, formatMonth } from '../../utils/vnDate.js';
import LargeAmount from '../../components/Amount/LargeAmount.jsx';
import Vnd from '../../components/Amount/Vnd.jsx';
import Icon from '../../components/Icon.jsx';
import CountUp from '../../components/Motion/CountUp.jsx';
import { WaitingText } from '../../components/Skeleton/Skeleton.jsx';
import styles from './DashboardHero.module.css';

const largeAmount = (value) => <LargeAmount value={value} />;

// One of the large numbers, or its place while it is on its way. The style sheet makes one with many digits smaller, so it
// never breaks in two; the unit behind it counts as one more character.
function HeroNumber({ value, className, testId }) {
  const waiting = value === undefined;
  return (
    <strong data-testid={testId} className={`${styles.oneLine} ${className}`} style={waiting ? undefined : { '--length': formatNumber(value).length + 1 }}>
      {waiting ? <WaitingText /> : <CountUp value={value} format={largeAmount} />}
    </strong>
  );
}

// What every pane of glass starts with: the icon, the label and the number
function TileNumber({ icon, label, value, testId }) {
  return (
    <>
      <span className={styles.tileHead}>
        <span className={styles.tileIcon}>
          <Icon name={icon} size={16} />
        </span>
        <span>{label}</span>
      </span>
      <HeroNumber value={value} className={styles.tileValue} testId={testId} />
    </>
  );
}

// Six small capsules: the same number over the last months, the chosen month lit
function Spark({ series }) {
  const biggest = Math.max(...series, 1);
  return (
    <span className={styles.spark} aria-hidden="true">
      {series.map((amount, index) => (
        <span
          key={index}
          className={index === series.length - 1 ? styles.sparkNow : ''}
          style={{ height: `${Math.max((amount / biggest) * 100, 8)}%` }}
        />
      ))}
    </span>
  );
}

// The money in the wallets and the open debts are always those of today. Under the numbers of another month they say so.
const isThisMonth = (month) => month === currentMonth();

// The money now, in all the wallets together: what can be used, then the balance and what is set aside
function MoneyNow({ month, accounts }) {
  const { t } = useTranslation();

  return (
    <article className={styles.money}>
      <span className="eyebrow">{t(isThisMonth(month) ? 'wallets.available' : 'dashboard.now.available')}</span>
      <HeroNumber value={accounts.available} className={styles.moneyValue} testId="stat-available" />
      <span className={styles.moneySplit}>
        <span>
          {t('wallets.actual')} <b data-testid="stat-actual"><Vnd value={accounts.balance} /></b>
        </span>
        <span>
          {t('wallets.saved')} <b data-testid="stat-saved"><Vnd value={accounts.saved} /></b>
        </span>
      </span>
    </article>
  );
}

// The debts the user borrowed are money that will go out, the ones the user lent are money that will come in
const DEBT_TILES = {
  borrow: { tone: 'expense', icon: 'arrowUpRight', name: 'payable' },
  lend: { tone: 'income', icon: 'arrowDownLeft', name: 'receivable' },
};

// What is still open of the debts of one kind; a click opens their list
function DebtTile({ kind, month, value, onOpen }) {
  const { t } = useTranslation();
  const { tone, icon, name } = DEBT_TILES[kind];

  return (
    <button
      type="button"
      className={`${styles.tile} ${styles.link}`}
      data-hue={tone}
      aria-haspopup="dialog"
      onClick={() => onOpen(kind)}
    >
      <TileNumber
        icon={icon}
        label={t(isThisMonth(month) ? `debts.${name}` : `dashboard.now.${name}`)}
        value={value}
        testId={`stat-${name}`}
      />
      <span className={styles.more}>
        {t('dashboard.seeDebts')}
        <Icon name="chevronRight" size={14} />
      </span>
    </button>
  );
}

// The share of the income that is still there. Money set aside for savings was not spent, so it counts as kept, and the words
// say so: income minus expense, the number above it, does not count it.
// share: undefined while the numbers load. Then the same words hold its place, however many lines they take.
function Kept({ share }) {
  const { t } = useTranslation();
  const waiting = share === undefined;
  return (
    <span className={`${styles.badge} ${waiting ? styles.waiting : ''}`} aria-hidden={waiting || undefined}>
      <Icon name="sprout" size={14} />
      {t('dashboard.notSpent', { percent: formatPercent(waiting ? 50 : share) })}
    </span>
  );
}

// The numbers the Dashboard leads with, all from GET /api/stats/summary:
// - the money now, in all the wallets together: what can be used (the largest number), the balance and what is set aside
// - the income and the expense of the month, the expense split into what was really spent and what went into savings
// - income minus expense, and what is still to pay back and to collect: these two open the list of their debts
// onOpenDebts('borrow' | 'lend') opens that list.
// For some minutes after a deploy the API can be older than the app and send no `accounts`: then those tiles are left out.
// While the numbers load they are undefined (waitingSummary.js), and their places are kept.
export default function DashboardHero({ month, summary, onOpenDebts }) {
  const { t } = useTranslation();
  const { accounts, totalIncome, totalExpense, balance, byMonth } = summary;
  const waiting = totalExpense === undefined;
  const saving = waiting ? undefined : summary.savingExpense ?? 0;
  const actual = summary.actualExpense ?? totalExpense;
  const kept = totalIncome > 0 ? Math.round(((totalIncome - actual) / totalIncome) * 100) : 0;

  return (
    <section className={styles.hero} aria-label={t('common.totalsFor', { period: formatMonth(month) })}>
      {accounts && <MoneyNow month={month} accounts={accounts} />}

      <article className={styles.tile} data-hue="income">
        <TileNumber icon="arrowDownLeft" label={t('common.totalIncome')} value={totalIncome} testId="stat-income" />
        <Spark series={byMonth.map((m) => m.income)} />
      </article>

      <article className={styles.tile} data-hue="expense">
        <TileNumber icon="arrowUpRight" label={t('common.totalExpense')} value={totalExpense} testId="stat-expense" />
        <span className={styles.parts}>
          <span>
            <i className={styles.spent} aria-hidden="true" />
            {t('dashboard.spentPart')} <b data-testid="stat-expense-actual"><Vnd value={actual} /></b>
          </span>
          <span>
            <i className={styles.saved} aria-hidden="true" />
            {t('transactions.label.saving')} <b data-testid="stat-expense-saving"><Vnd value={saving} /></b>
          </span>
        </span>
        <Spark series={byMonth.map((m) => m.expense)} />
      </article>

      <article className={`${styles.tile} ${styles.net}`}>
        <TileNumber icon="chart" label={t('common.net')} value={balance} testId="stat-balance" />
        {(waiting || kept > 0) && <Kept share={waiting ? undefined : kept} />}
      </article>

      {accounts && <DebtTile kind="borrow" month={month} value={accounts.payable} onOpen={onOpenDebts} />}
      {accounts && <DebtTile kind="lend" month={month} value={accounts.receivable} onOpen={onOpenDebts} />}
    </section>
  );
}
