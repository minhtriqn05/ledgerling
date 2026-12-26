import { useTranslation } from 'react-i18next';
import { formatNumber, formatPercent, formatVnd, vndGap, vndSymbol } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import Icon from '../../components/Icon.jsx';
import CountUp from '../../components/Motion/CountUp.jsx';
import Reveal from '../../components/Motion/Reveal.jsx';
import styles from './DashboardHero.module.css';

// A line may break only after a group separator (20,|800,|000), so a very large amount wraps by groups of digits
// instead of leaving its card. An amount that fits stays on one line.
const breakAfterSeparators = (text) => text.split(/(?<=[^\d-])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

// The amount with a smaller, softer unit next to it
const heroAmount = (value) => (
  <>
    {breakAfterSeparators(formatNumber(value))}
    <small>
      {vndGap()}
      {vndSymbol()}
    </small>
  </>
);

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
      <strong data-testid={testId} className={styles.tileValue}>
        <CountUp value={value} format={heroAmount} />
      </strong>
    </>
  );
}

// Six small capsules: the same number over the last months, the chosen month lit
function Spark({ series }) {
  const biggest = Math.max(...series, 1);
  return (
    <span className={styles.spark} aria-hidden="true">
      {series.map((amount, index) => (
        <span key={index} className={index === series.length - 1 ? styles.sparkNow : ''} style={{ height: `${Math.max((amount / biggest) * 100, 8)}%` }} />
      ))}
    </span>
  );
}

// The numbers the Dashboard leads with, all from GET /api/stats/summary:
// - the money now, in all the wallets together: what can be used (the largest number), the balance and what is set aside
// - the income and the expense of the month, the expense split into what was really spent and what went into savings
// - income minus expense, and what is still to pay back and to collect: these two open the list of their debts
// onOpenDebts('borrow' | 'lend') opens that list.
// An answer saved on this device before the app had savings and debts has no `accounts`: then those tiles are left out.
export default function DashboardHero({ month, summary, onOpenDebts }) {
  const { t } = useTranslation();
  const { accounts, totalIncome, totalExpense, balance, byMonth } = summary;
  const saving = summary.savingExpense ?? 0;
  const actual = summary.actualExpense ?? totalExpense;
  // The share of the income that is still there. Money set aside for savings was not spent, so it counts as kept.
  const notSpent = totalIncome > 0 ? Math.round(((totalIncome - actual) / totalIncome) * 100) : 0;

  const debtTile = (kind, value) => (
    <Reveal
      as="button"
      type="button"
      index={4}
      className={`${styles.tile} ${styles.link} ${kind === 'borrow' ? styles.expense : styles.income}`}
      aria-haspopup="dialog"
      onClick={() => onOpenDebts(kind)}
    >
      <TileNumber
        icon={kind === 'borrow' ? 'arrowUpRight' : 'arrowDownLeft'}
        label={t(kind === 'borrow' ? 'debts.payable' : 'debts.receivable')}
        value={value}
        testId={kind === 'borrow' ? 'stat-payable' : 'stat-receivable'}
      />
      <span className={styles.more}>
        {t('dashboard.seeDebts')}
        <Icon name="chevronRight" size={14} />
      </span>
    </Reveal>
  );

  return (
    <section className={styles.hero} aria-label={t('common.totalsFor', { period: formatMonth(month) })}>
      {accounts && (
        <Reveal as="article" className={styles.money}>
          <span className="eyebrow">{t('wallets.available')}</span>
          <strong data-testid="stat-available" className={styles.moneyValue}>
            <CountUp value={accounts.available} format={heroAmount} />
          </strong>
          <span className={styles.moneySplit}>
            <span>
              {t('wallets.actual')} <b data-testid="stat-actual">{formatVnd(accounts.balance)}</b>
            </span>
            <span>
              {t('wallets.saved')} <b data-testid="stat-saved">{formatVnd(accounts.saved)}</b>
            </span>
          </span>
        </Reveal>
      )}

      <Reveal as="article" index={1} className={`${styles.tile} ${styles.income}`}>
        <TileNumber icon="arrowDownLeft" label={t('common.totalIncome')} value={totalIncome} testId="stat-income" />
        <Spark series={byMonth.map((m) => m.income)} />
      </Reveal>

      <Reveal as="article" index={2} className={`${styles.tile} ${styles.expense}`}>
        <TileNumber icon="arrowUpRight" label={t('common.totalExpense')} value={totalExpense} testId="stat-expense" />
        <span className={styles.parts}>
          <span>
            <i className={styles.spent} aria-hidden="true" />
            {t('dashboard.spentPart')} <b data-testid="stat-expense-actual">{formatVnd(actual)}</b>
          </span>
          <span>
            <i className={styles.saved} aria-hidden="true" />
            {t('transactions.label.saving')} <b data-testid="stat-expense-saving">{formatVnd(saving)}</b>
          </span>
        </span>
        <Spark series={byMonth.map((m) => m.expense)} />
      </Reveal>

      <Reveal as="article" index={3} className={`${styles.tile} ${styles.net}`}>
        <TileNumber icon="chart" label={t('dashboard.monthNet')} value={balance} testId="stat-balance" />
        {notSpent > 0 && (
          <span className={styles.badge}>
            <Icon name="sprout" size={14} />
            {t('dashboard.notSpent', { percent: formatPercent(notSpent) })}
          </span>
        )}
      </Reveal>

      {accounts && debtTile('borrow', accounts.payable)}
      {accounts && debtTile('lend', accounts.receivable)}
    </section>
  );
}
