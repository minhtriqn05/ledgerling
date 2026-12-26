import { useTranslation } from 'react-i18next';
import { formatMonth } from '../../utils/vnDate.js';
import InsightsCard from '../reports/InsightsCard.jsx';
import BudgetAlerts from './BudgetAlerts.jsx';
import CategorySpending from './CategorySpending.jsx';
import EmptyPeriod from './EmptyPeriod.jsx';
import GetStarted from './GetStarted.jsx';
import RecentTransactions from './RecentTransactions.jsx';
import SavingsGoals from './SavingsGoals.jsx';
import SpendingChart from './SpendingChart.jsx';
import WalletsCard from './WalletsCard.jsx';
import styles from './DashboardCards.module.css';

// The cards below the hero, in two columns: the charts and the newest transactions on the left, a narrower rail with the
// wallets, budget alerts, savings and insights on the right. The charts get their numbers from the summary, the other cards ask
// their own question. All of it comes with one request (api/together.js), and "Try again" on a card asks for that part alone.
export function DashboardCards({ month, summary }) {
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

// The Dashboard of an account without a transaction. The "Get started" card shows the first steps and ticks the budget and
// savings steps by itself. Budgets can be there before the first expense, and their card shows every budget of the month.
export function FirstSteps({ month }) {
  const { t } = useTranslation();
  return (
    <>
      <GetStarted />
      <EmptyPeriod title={t('transactions.noneInMonth', { month: formatMonth(month) })} text={t('dashboard.emptyText')} />
      <BudgetAlerts month={month} onlyWithBudgets />
    </>
  );
}
