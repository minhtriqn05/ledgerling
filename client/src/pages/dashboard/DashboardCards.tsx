import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { endFirstSteps, hasFirstSteps, keepFirstSteps } from '../../utils/firstSteps.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import KeepApart from '../../components/ErrorBoundary/KeepApart.tsx';
import InsightsCard from '../reports/InsightsCard.tsx';
import Attention from './Attention.tsx';
import BudgetAlerts from './BudgetAlerts.tsx';
import CategorySpending from './CategorySpending.tsx';
import EmptyPeriod from './EmptyPeriod.tsx';
import GetStarted from './GetStarted.tsx';
import MonthFlow from './MonthFlow.tsx';
import RecentTransactions from './RecentTransactions.tsx';
import SavingsGoals from './SavingsGoals.tsx';
import SpendingChart from './SpendingChart.tsx';
import WalletsCard from './WalletsCard.tsx';
import type { DashboardNumbers } from './waitingSummary.ts';
import styles from './DashboardCards.module.css';

// What stands below the picture, by how soon it needs somebody. First the month in three numbers. Then two columns: on the left
// where the money goes (the charts, the newest transactions), on the right what to act on (the debts, the budgets), then the
// savings and the wallets, which get a column of their own on a very wide screen. The insights fill the shorter side.
// The numbers come from the summary, the other cards ask their own question. All of it comes with one request (api/together.ts),
// and "Try again" on a card asks for that part alone.
// For some minutes after a deploy the API can be older than the app and send no `accounts`: then the debts are left out.
interface DashboardCardsProps {
  month: string;
  summary: DashboardNumbers;
  onOpenDebts: (kind: Debt['kind']) => void;
}

// The steps that a new account has not done yet, above its first numbers
function OpenSteps() {
  const { user } = useAuth();
  const [open, setOpen] = useState(() => hasFirstSteps(user?._id));
  if (!open) return null;

  function close() {
    endFirstSteps();
    setOpen(false);
  }
  return <GetStarted hasTransactions onClose={close} />;
}

export function DashboardCards({ month, summary, onOpenDebts }: DashboardCardsProps) {
  return (
    <>
      <KeepApart>
        <OpenSteps />
      </KeepApart>
      <KeepApart>
        <MonthFlow month={month} summary={summary} />
      </KeepApart>
      <div className={styles.columns}>
        <div className={`${styles.column} ${styles.main}`}>
          <KeepApart>
            <SpendingChart month={month} byMonth={summary.byMonth} />
            <RecentTransactions month={month} />
            <CategorySpending month={month} expenseByCategory={summary.expenseByCategory} />
          </KeepApart>
        </div>
        <div className={styles.rail}>
          <div className={styles.column}>
            <KeepApart>
              {summary.accounts && <Attention month={month} accounts={summary.accounts} onOpenDebts={onOpenDebts} />}
              <BudgetAlerts month={month} />
            </KeepApart>
          </div>
          <div className={styles.column}>
            <KeepApart>
              <SavingsGoals />
              <WalletsCard />
            </KeepApart>
          </div>
        </div>
        <div className={styles.insights}>
          <KeepApart>
            <InsightsCard month={month} />
          </KeepApart>
        </div>
      </div>
    </>
  );
}

// The Dashboard of an account without a transaction. The "Get started" card shows the first steps and ticks the budget and
// savings steps by itself. Budgets can be there before the first expense, and their card shows every budget of the month.
export function FirstSteps({ month }: { month: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  useEffect(() => {
    if (user && !user.isDemo) keepFirstSteps(user._id);
  }, [user]);
  return (
    <>
      <GetStarted />
      <EmptyPeriod title={t('transactions.noneInMonth', { month: formatMonth(month) })} text={t('dashboard.emptyText')} />
      <BudgetAlerts month={month} onlyWithBudgets />
    </>
  );
}
