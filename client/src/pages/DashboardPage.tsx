import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { currentMonth, partOfDay } from '../utils/vnDate.ts';
import Changing from '../components/Changing/Changing.tsx';
import ErrorState from '../components/ErrorState/ErrorState.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import SrOnly from '../components/SrOnly/SrOnly.tsx';
import ThreeBalances from '../components/ThreeBalances/ThreeBalances.tsx';
import { DashboardParts, FirstSteps } from './dashboard/DashboardParts.tsx';
import { useSummary } from './dashboard/useSummary.ts';
import { waitingSummary, type DashboardNumbers } from './dashboard/waitingSummary.ts';
import styles from './DashboardPage.module.css';

interface HeadProps {
  month: string;
  accounts?: DashboardNumbers['accounts'];
  isNew: boolean;
}

// The valley at this hour, and on it the money that can be used. It is always the money of today, so beside the numbers of another
// month it says "now". An account without a single transaction reads what to do first.
function DashboardHead({ month, accounts = {}, isNew }: HeadProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const name = user?.name;
  const greeting = name && t(isNew ? 'dashboard.greeting.new' : `dashboard.greeting.${partOfDay()}`, { name });

  return (
    <PageHeader
      object="coin"
      tall
      title={t('nav.dashboard')}
      subtitle={isNew && t('onboarding.subtitle')}
      lead={
        <>
          {greeting && <p>{greeting}</p>}
          <ThreeBalances lead="available" leadLabel={month === currentMonth() ? undefined : t('dashboard.now.available')} balances={accounts} alone={isNew} testId="stat" />
        </>
      }
    />
  );
}

// While the numbers load, all of the page is there without them, so nothing jumps when they come.
export default function DashboardPage() {
  const { t } = useTranslation();
  const { month, setMonth, summary, started, loading, error, changing, retry } = useSummary();
  // While the numbers of another month are on their way, those on screen keep the name of their own
  const shown = summary?.month ?? month;
  const numbers = loading ? waitingSummary(month) : summary;

  return (
    <Page head={<DashboardHead month={shown} accounts={numbers?.accounts} isNew={!started} />}>
      <SrOnly role="status">{loading && t('dashboard.loading')}</SrOnly>
      {error && <ErrorState message={error} onRetry={retry} />}
      {numbers && (
        <Changing busy={changing} className={styles.parts}>
          {started ? <DashboardParts month={month} shown={shown} onMonth={setMonth} summary={numbers} /> : <FirstSteps />}
        </Changing>
      )}
    </Page>
  );
}
