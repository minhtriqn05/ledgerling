import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { formatMonth, vietnamHour } from '../utils/vnDate.js';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import LoadingState from '../components/LoadingState/LoadingState.jsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import BudgetAlerts from './dashboard/BudgetAlerts.jsx';
import CategorySpending from './dashboard/CategorySpending.jsx';
import DashboardHero from './dashboard/DashboardHero.jsx';
import DebtListDialog from './dashboard/DebtListDialog.jsx';
import EmptyPeriod from './dashboard/EmptyPeriod.jsx';
import GetStarted from './dashboard/GetStarted.jsx';
import RecentTransactions from './dashboard/RecentTransactions.jsx';
import SavingsGoals from './dashboard/SavingsGoals.jsx';
import SpendingChart from './dashboard/SpendingChart.jsx';
import WalletsCard from './dashboard/WalletsCard.jsx';
import { useSummary } from './dashboard/useSummary.js';
import InsightsCard from './reports/InsightsCard.jsx';
import styles from './DashboardPage.module.css';

// The first words of the hero, by the hour in Vietnam (keys in dashboard.greeting)
function greetingKey(hour) {
  if (hour < 5) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

// Header: the hero with the money now, the income and the expense of the month, and the debts (DashboardHero.jsx).
// Below it two columns: the charts and the newest transactions on the left, a narrower rail with the wallets, budget alerts,
// savings and insights on the right. The numbers of the hero, the monthly chart and the categories come from
// GET /api/stats/summary. The other cards load their own data.
export default function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { month, changeMonth, summary, loading, error, retry } = useSummary();
  // The list of debts that is open: null, 'borrow' (still to pay back) or 'lend' (still to collect)
  const [debtList, setDebtList] = useState(null);

  const ready = !loading && !error;
  // An account without a single transaction gets the first steps instead of the charts. The API says which one that is:
  // totals of 0 do not (a debt that was borrowed and paid back adds up to 0). An older API does not send the flag yet.
  const hasTransactions = ready && (summary.hasTransactions ?? summary.byMonth.some((m) => m.income !== 0 || m.expense !== 0));
  // The money in the wallets shows as soon as there is some, also before the first transaction
  const hasMoney = ready && Boolean(summary.accounts?.balance || summary.accounts?.saved);

  // The part under the hero shows one of four states: loading, error, empty or the two columns.
  function renderContent() {
    if (loading) return <LoadingState skeleton="cards">{t('dashboard.loading')}</LoadingState>;
    if (error) return <ErrorState message={error} onRetry={retry} />;

    if (!hasTransactions) {
      // The "Get started" card shows the first steps and ticks the budget and savings steps by itself. Budgets can be there
      // before the first expense, and their card shows every budget of the month.
      return (
        <>
          <GetStarted />
          <EmptyPeriod title={t('transactions.noneInMonth', { month: formatMonth(month) })} text={t('dashboard.emptyText')} />
          <BudgetAlerts month={month} onlyWithBudgets />
        </>
      );
    }

    return (
      <div className={styles.columns}>
        <div className={styles.mainColumn}>
          <SpendingChart month={month} byMonth={summary.byMonth} />
          <CategorySpending month={month} expenseByCategory={summary.expenseByCategory} />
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
    <Page tight>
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
    </Page>
  );
}
