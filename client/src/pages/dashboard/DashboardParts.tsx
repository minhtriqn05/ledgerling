import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { endFirstSteps, hasFirstSteps, keepFirstSteps } from '../../utils/firstSteps.ts';
import KeepApart from '../../components/ErrorBoundary/KeepApart.tsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.tsx';
import { TwoSections } from '../../components/PageSection/PageSection.tsx';
import AccountReminder from './AccountReminder.tsx';
import GetStarted from './GetStarted.tsx';
import MoneyPlaces from './MoneyPlaces.tsx';
import MonthBudgets from './MonthBudgets.tsx';
import MonthNumbers from './MonthNumbers.tsx';
import OpenGoals from './OpenGoals.tsx';
import RecentTransactions from './RecentTransactions.tsx';
import SpendingChart from './SpendingChart.tsx';
import type { DashboardNumbers } from './waitingSummary.ts';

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

interface DashboardPartsProps {
  month: string; // the one that was chosen
  shown: string; // the one of the numbers on screen, while those of another month are on their way
  onMonth: (month: string) => void;
  summary: DashboardNumbers;
}

// What stands on the paper: the month in four numbers, where its money went, the budgets and the newest transactions, and then what
// is there whatever the month: the savings goals and the wallets.
// The numbers come from the summary, the other parts ask their own question. All of it comes with one request (api/together.ts),
// and "Try again" on a part asks for that part alone.
export function DashboardParts({ month, shown, onMonth, summary }: DashboardPartsProps) {
  const { user } = useAuth();
  return (
    <>
      <KeepApart>
        {user && <AccountReminder user={user} />}
        <OpenSteps />
      </KeepApart>
      <section>
        <MonthPicker as="h2" month={month} onChange={onMonth} />
        <KeepApart>
          <MonthNumbers month={shown} summary={summary} />
        </KeepApart>
      </section>
      <KeepApart>
        <SpendingChart month={shown} byMonth={summary.byMonth} />
      </KeepApart>
      <TwoSections>
        <KeepApart>
          <MonthBudgets month={shown} />
          <RecentTransactions month={shown} />
        </KeepApart>
      </TwoSections>
      <KeepApart>
        <OpenGoals />
        <MoneyPlaces />
      </KeepApart>
    </>
  );
}

// The Dashboard of an account without a transaction: the first steps, which tick themselves.
export function FirstSteps() {
  const { user } = useAuth();
  useEffect(() => {
    if (user && !user.isDemo) keepFirstSteps(user._id);
  }, [user]);
  return <GetStarted />;
}
