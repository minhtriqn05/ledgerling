import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Budget } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { budgetsOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { BUDGET_TONES, budgetLeftText } from '../../utils/budgets.ts';
import { formatPercent, formatVnd } from '../../utils/format.ts';
import { formatMonth, formatMonthTitle } from '../../utils/vnDate.ts';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import Vnd from '../../components/Amount/Vnd.tsx';
import Button from '../../components/Button/Button.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import CardNote from './CardNote.tsx';
import ProgressItem from './ProgressItem.tsx';
import styles from './BudgetAlerts.module.css';

// The fullest budget first; two equally full ones by name
function byFullness(a: Budget, b: Budget) {
  return b.percent - a.percent || a.category.name.localeCompare(b.category.name);
}

// A budget that is on its way to the API: only the limit is known (and what was spent, when it had another limit before)
function SavingBudget({ budget: { category, spent, amount } }: { budget: Budget }) {
  return (
    <ProgressItem
      className={styles.budget}
      mark={<CategoryMark category={category} />}
      name={category.name}
      aside={<Skeleton width="5em" />}
      percent={0}
      aria-busy="true"
    >
      <span className={styles.amounts}>
        <strong>
          <Vnd value={spent} />
        </strong>{' '}
        / {formatVnd(amount)}
      </span>
      <Skeleton width="5em" />
    </ProgressItem>
  );
}

// What was spent of the limit and in percent, what is left (or by how much it is over), a progress bar and the status in
// words: green below 80%, yellow from 80% to 100%, red above 100% (budget.status, worked out by the server).
function BudgetItem({ budget }: { budget: Shown<Budget> }) {
  const { t } = useTranslation();
  const { category, status, spent, amount, remaining, percent } = budget;
  if (budget.saving) return <SavingBudget budget={budget} />;

  return (
    <ProgressItem
      className={styles.budget}
      data-status={status}
      data-hue={BUDGET_TONES[status]}
      mark={<CategoryMark category={category} />}
      name={category.name}
      aside={<span className={styles.status}>{t(`dashboard.budgetStatus.${status}`)}</span>}
      percent={Math.min(percent, 100)}
      percentText={t('budgets.percentUsed', { percent })}
    >
      <span className={styles.amounts}>
        <strong>{formatVnd(spent)}</strong> / {formatVnd(amount)} ({formatPercent(percent)})
      </span>
      <span className={styles.left}>{budgetLeftText(t, remaining)}</span>
    </ProgressItem>
  );
}

// "Budget alerts" card: every budget of the month, also the ones that are fine.
// The card has four states: loading, error (a short message), no budgets yet, or the budgets.
// onlyWithBudgets: no card at all until there is a budget to show (a new account already sees the first steps).
export default function BudgetAlerts({ month, onlyWithBudgets = false }: { month: string; onlyWithBudgets?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: budgets, loading, error } = useAnswer(budgetsOf(month));
  if (onlyWithBudgets && (loading || !budgets?.length)) return null;

  const openBudgets = () => navigate('/budgets');

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={4} height="74px">{t('budgets.loading')}</LoadingState>;
    if (error) return <CardNote text={t('dashboard.budgetsFailed')} />;

    // Not loading and no error: the answer is there
    if (budgets!.length === 0) {
      return (
        <CardNote text={t('dashboard.noBudgets', { month: formatMonth(month) })}>
          <Button needsNetwork icon="plus" onClick={openBudgets}>
            {t('dashboard.createBudget')}
          </Button>
        </CardNote>
      );
    }

    return (
      <ul className={styles.list}>
        {[...budgets!].sort(byFullness).map((budget) => (
          <BudgetItem key={budget._id} budget={budget} />
        ))}
      </ul>
    );
  }

  return (
    <CollapsibleCard
      id="dashboard.budgetAlerts"
      title={t('dashboard.budgetAlerts')}
      subtitle={formatMonthTitle(month)}
      actions={
        <Button variant="secondary" size="sm" aria-label={t('dashboard.manageBudgets')} onClick={openBudgets}>
          {t('dashboard.manage')}
        </Button>
      }
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
