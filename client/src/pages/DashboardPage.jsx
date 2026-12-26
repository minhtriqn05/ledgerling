import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { getSummary } from '../api/stats.js';
import { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCompact, formatPercent } from '../utils/format.js';
import { currentMonth, formatMonth, vietnamHour } from '../utils/vnDate.js';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.jsx';
import CollapsibleCard from '../components/CollapsibleCard/CollapsibleCard.jsx';
import Button from '../components/Button/Button.jsx';
import EmptyState from '../components/EmptyState/EmptyState.jsx';
import LoadingState from '../components/LoadingState/LoadingState.jsx';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import BudgetAlerts from './dashboard/BudgetAlerts.jsx';
import DashboardHero from './dashboard/DashboardHero.jsx';
import DebtListDialog from './dashboard/DebtListDialog.jsx';
import GetStarted from './dashboard/GetStarted.jsx';
import RecentTransactions from './dashboard/RecentTransactions.jsx';
import SavingsGoals from './dashboard/SavingsGoals.jsx';
import SpendingChart from './dashboard/SpendingChart.jsx';
import WalletsCard from './dashboard/WalletsCard.jsx';
import CategoryMark from '../components/CategoryMark/CategoryMark.jsx';
import InsightsCard from './reports/InsightsCard.jsx';
import { CategoryDonut } from './dashboard/DashboardCharts.jsx';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import styles from './DashboardPage.module.css';

// Header: the hero with the money now, the income and the expense of the month, and the debts (DashboardHero.jsx).
// Below it two columns: the charts and the newest transactions on the left, a narrower rail with the wallets, budget alerts,
// savings and insights on the right. The numbers of the hero, the monthly chart and the categories come from
// GET /api/stats/summary. The other cards load their own data.

// The first words of the hero, by the hour in Vietnam (keys in dashboard.greeting)
function greetingKey(hour) {
  if (hour < 5) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  // "Try again" changes this, which runs the effect below again
  const [reloadKey, setReloadKey] = useState(0);
  // The list of debts that is open: null, 'borrow' (still to pay back) or 'lend' (still to collect)
  const [debtList, setDebtList] = useState(null);

  // Everything in the hero and the monthly charts comes from one request, repeated whenever the month changes.
  useEffect(() => {
    let cancelled = false; // StrictMode runs effects twice in dev; ignore an outdated answer
    getSummary(month)
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setLoadError('');
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month, reloadKey]);

  // Another device changed something: the numbers change in place, without a loading state
  useLiveRefresh(['transactions', 'categories', 'budgets', 'goals', 'debts', 'wallets', 'recurring'], () => setReloadKey((key) => key + 1));

  // Shows "Loading…" again and clears an old error; every change that reloads the data calls this first.
  function startLoading() {
    setLoading(true);
    setLoadError('');
  }

  function changeMonth(nextMonth) {
    startLoading();
    setMonth(nextMonth);
  }

  function retry() {
    startLoading();
    setReloadKey((key) => key + 1);
  }

  const ready = !loading && !loadError;
  // An account without a single transaction gets the first steps instead of the charts. The API says which one that is:
  // totals of 0 do not (a debt that was borrowed and paid back adds up to 0). An older API does not send the flag yet.
  const hasTransactions = ready && (summary.hasTransactions ?? summary.byMonth.some((m) => m.income !== 0 || m.expense !== 0));
  // The money in the wallets shows as soon as there is some, also before the first transaction
  const hasMoney = ready && Boolean(summary.accounts?.balance || summary.accounts?.saved);

  // The part under the hero shows one of four states: loading, error, empty or the two columns.
  function renderContent() {
    if (loading) return <LoadingState skeleton="cards">{t('dashboard.loading')}</LoadingState>;
    if (loadError) return <ErrorState message={loadError} onRetry={retry} />;

    if (!hasTransactions) {
      // The "Get started" card shows the first steps and ticks the budget and savings steps by itself. Budgets can be there
      // before the first expense, and their card shows every budget of the month.
      return (
        <>
          <GetStarted />
          <EmptyState
            icon="chart"
            title={t('transactions.noneInMonth', { month: formatMonth(month) })}
            text={t('dashboard.emptyText')}
          >
            <Button needsNetwork icon="plus" onClick={() => navigate('/transactions')}>
              {t('transactions.add')}
            </Button>
          </EmptyState>
          <BudgetAlerts month={month} onlyWithBudgets />
        </>
      );
    }

    // The money set aside is in a category of the app itself, so it has the name of the app in the user's language
    const categories = summary.expenseByCategory.map((c) => (c.type === 'saving' ? { ...c, name: t('transactions.label.saving') } : c));
    const categoryTotal = categories.reduce((sum, c) => sum + c.total, 0);
    const biggest = categories.length > 0 ? categories[0].total : 0; // the API sorts biggest first

    return (
      <div className={styles.columns}>
        <div className={styles.mainColumn}>
          <SpendingChart month={month} byMonth={summary.byMonth} />

          <CollapsibleCard id="dashboard.spendingByCategory" icon="pie" tone="sun" title={t('dashboard.spendingByCategory')} subtitle={formatMonth(month)}>
            {categories.length === 0 ? (
              <p className={styles.cardStatus}>{t('dashboard.noExpenses', { month: formatMonth(month) })}</p>
            ) : (
              <div className={styles.spending}>
                <CategoryDonut data={categories} total={categoryTotal} />
                <ul className={styles.categoryList}>
                  {categories.map((c) => (
                    <li key={c.categoryId} style={{ '--tone': c.color }}>
                      <span className={styles.categoryName}>
                        <CategoryMark category={c} />
                        <span>{c.name}</span>
                      </span>
                      <span className={styles.categoryBar} aria-hidden="true">
                        <span style={{ width: `${(c.total / biggest) * 100}%` }} />
                      </span>
                      <span className={styles.categoryAmount}>{formatCompact(c.total)}</span>
                      <span className={styles.categoryShare}>{formatPercent(Math.round((c.total / categoryTotal) * 100))}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CollapsibleCard>

          <RecentTransactions month={month} />
        </div>

        <div className={styles.rail}>
          <WalletsCard />
          <section className={styles.railGroup}>
            <BudgetAlerts month={month} />
            <SavingsGoals />
          </section>
          <InsightsCard month={month} />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        logo
        eyebrow={user?.name ? t(`dashboard.greeting.${greetingKey(vietnamHour())}`, { name: user.name }) : undefined}
        title={t('nav.dashboard')}
        subtitle={t('dashboard.subtitle', { month: formatMonth(month) })}
        stats={hasTransactions || hasMoney ? <DashboardHero month={month} summary={summary} onOpenDebts={setDebtList} /> : null}
      >
        <MonthPicker month={month} onChange={changeMonth} />
      </PageHeader>

      {renderContent()}

      <AnimatePresence>{debtList && <DebtListDialog key={debtList} kind={debtList} onClose={() => setDebtList(null)} />}</AnimatePresence>
    </div>
  );
}
