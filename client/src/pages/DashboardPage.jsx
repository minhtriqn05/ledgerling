import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { useDialogs } from '../hooks/useDialogs.js';
import { formatMonth, partOfDay } from '../utils/vnDate.js';
import Changing from '../components/Changing/Changing.jsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import SrOnly from '../components/SrOnly/SrOnly.jsx';
import { DashboardCards, FirstSteps } from './dashboard/DashboardCards.jsx';
import DashboardHero from './dashboard/DashboardHero.jsx';
import { useSummary } from './dashboard/useSummary.js';
import { waitingSummary } from './dashboard/waitingSummary.js';
import styles from './DashboardPage.module.css';

const DashboardDialogs = lazyDialogs(() => import('./dashboard/DashboardDialogs.jsx'));

// The money in the wallets shows as soon as there is some, also before the first transaction
const anyMoney = ({ accounts }) => Boolean(accounts?.balance || accounts?.saved);

// Header: the hero with the money now, the income and the expense of the month, and the debts (DashboardHero.jsx). Below it
// the cards (DashboardCards.jsx). While the numbers load, both are there without them, so nothing jumps when they come.
// An account without a single transaction gets the first steps instead of the charts.
export default function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { month, setMonth, summary, started, loading, error, changing, retry } = useSummary();
  const dialogs = useDialogs();
  const { open } = dialogs;
  // While the numbers of another month are on their way, those on screen keep the name of their own
  const shown = summary?.month ?? month;
  const numbers = loading ? waitingSummary(month) : summary;

  return (
    <Page tight>
      <PageHeader
        logo
        eyebrow={user?.name ? t(`dashboard.greeting.${partOfDay()}`, { name: user.name }) : undefined}
        title={t('nav.dashboard')}
        subtitle={t('dashboard.subtitle', { month: formatMonth(shown) })}
        stats={
          numbers && (started || anyMoney(numbers)) ? (
            <Changing busy={changing}>
              <DashboardHero month={shown} summary={numbers} onOpenDebts={(kind) => open('debts', { kind })} />
            </Changing>
          ) : null
        }
      >
        <MonthPicker month={month} onChange={setMonth} />
      </PageHeader>

      <SrOnly role="status">{loading && t('dashboard.loading')}</SrOnly>
      {error && <ErrorState message={error} onRetry={retry} />}
      {numbers && (
        <Changing busy={changing} className={styles.content}>
          {started ? <DashboardCards month={shown} summary={numbers} /> : <FirstSteps month={shown} />}
        </Changing>
      )}

      <DashboardDialogs dialogs={dialogs} />
    </Page>
  );
}
