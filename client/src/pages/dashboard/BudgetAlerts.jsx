import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getBudgets } from '../../api/budgets.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { BUDGET_TONES, budgetLeftText } from '../../utils/budgets.js';
import { formatPercent, formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import Button from '../../components/Button/Button.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import CardNote from './CardNote.jsx';
import ProgressItem from './ProgressItem.jsx';
import styles from './BudgetAlerts.module.css';

// The fullest budget first; two equally full ones by name
function byFullness(a, b) {
  return b.percent - a.percent || a.category.name.localeCompare(b.category.name);
}

// What was spent of the limit and in percent, what is left (or by how much it is over), a progress bar and the status in
// words: green below 80%, yellow from 80% to 100%, red above 100% (budget.status, worked out by the server).
function BudgetItem({ budget }) {
  const { t } = useTranslation();
  const { category, status, spent, amount, remaining, percent } = budget;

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
// It loads its own data, so a failed request never breaks the rest of the dashboard: the card shows a short
// message instead. The card has four states: loading, error, no budgets yet, or the budgets.
// onlyWithBudgets: no card at all until there is a budget to show (a new account already sees the first steps).
export default function BudgetAlerts({ month, onlyWithBudgets = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: budgets, loading, error, refresh } = useLoad(() => getBudgets(month), [month]);
  useLiveRefresh(['budgets', 'transactions', 'categories'], refresh);
  if (onlyWithBudgets && (loading || !budgets?.length)) return null;

  const openBudgets = () => navigate('/budgets');

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={2}>{t('budgets.loading')}</LoadingState>;
    if (error) return <CardNote text={t('dashboard.budgetsFailed')} />;

    if (budgets.length === 0) {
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
        {[...budgets].sort(byFullness).map((budget) => (
          <BudgetItem key={budget._id} budget={budget} />
        ))}
      </ul>
    );
  }

  return (
    <CollapsibleCard
      id="dashboard.budgetAlerts"
      icon="alert"
      tone="coral"
      title={t('dashboard.budgetAlerts')}
      subtitle={formatMonth(month)}
      actions={
        <Button variant="secondary" size="sm" onClick={openBudgets}>
          {t('dashboard.manageBudgets')}
        </Button>
      }
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
