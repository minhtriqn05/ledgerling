import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { budgetsOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatMonth } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import BudgetRows from '../budgets/BudgetRows.tsx';
import CardNote from './CardNote.tsx';
import ViewAllButton from './ViewAllButton.tsx';

function Budgets({ month }: { month: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: budgets, loading, error, reload } = useAnswer(budgetsOf(month));
  if (error) return <CardNote text={t('dashboard.budgetsFailed')} onRetry={reload} />;
  if (loading || !budgets) return <LoadingState skeleton="rows" count={4} height="74px">{t('budgets.loading')}</LoadingState>;
  if (budgets.length === 0) {
    return (
      <CardNote text={t('dashboard.noBudgets', { month: formatMonth(month) })}>
        <Button needsNetwork size="sm" icon="plus" onClick={() => navigate('/budgets')}>
          {t('dashboard.createBudget')}
        </Button>
      </CardNote>
    );
  }
  return <BudgetRows budgets={budgets} />;
}

// "Budgets": every budget of the month, also the ones that are fine
export default function MonthBudgets({ month }: { month: string }) {
  const { t } = useTranslation();
  return (
    <PageSection title={t('nav.budgets')} actions={<ViewAllButton to="/budgets">{t('dashboard.setLimits')}</ViewAllButton>}>
      <Budgets month={month} />
    </PageSection>
  );
}
