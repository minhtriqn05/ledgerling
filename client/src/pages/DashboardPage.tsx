import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { useDialogs } from '../hooks/useDialogs.ts';
import { formatMonth, partOfDay } from '../utils/vnDate.ts';
import Changing from '../components/Changing/Changing.tsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import ErrorState from '../components/ErrorState/ErrorState.tsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import SrOnly from '../components/SrOnly/SrOnly.tsx';
import { DashboardCards, FirstSteps } from './dashboard/DashboardCards.tsx';
import DashboardHero from './dashboard/DashboardHero.tsx';
import { useSummary } from './dashboard/useSummary.ts';
import { waitingSummary, type DashboardNumbers } from './dashboard/waitingSummary.ts';
import styles from './DashboardPage.module.css';

const DashboardDialogs = lazyDialogs(() => import('./dashboard/DashboardDialogs.tsx'));

// The money in the wallets shows as soon as there is some, also before the first transaction
const anyMoney = ({ accounts }: DashboardNumbers) => Boolean(accounts?.balance || accounts?.saved);

// Header: the rice terraces at this hour, and on them the money that can be used (DashboardHero.tsx). Below it the month in three
// numbers and the cards (DashboardCards.tsx). While the numbers load, all of it is there without them, so nothing jumps when they
// come.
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
        scene
        eyebrow={user?.name ? t(`dashboard.greeting.${partOfDay()}`, { name: user.name }) : undefined}
        title={t('nav.dashboard')}
        subtitle={t('dashboard.subtitle', { month: formatMonth(shown) })}
        stats={
          numbers?.accounts && (started || anyMoney(numbers)) ? (
            <Changing busy={changing}>
              <DashboardHero month={shown} accounts={numbers.accounts} />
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
          {started ? (
            <DashboardCards month={shown} summary={numbers} onOpenDebts={(kind) => open('debts', { kind })} />
          ) : (
            <FirstSteps month={shown} />
          )}
        </Changing>
      )}

      <DashboardDialogs dialogs={dialogs} />
    </Page>
  );
}
