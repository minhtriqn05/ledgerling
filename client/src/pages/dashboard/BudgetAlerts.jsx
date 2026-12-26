import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getBudgets } from '../../api/budgets.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatPercent, formatVnd } from '../../utils/format.js';
import { formatMonth } from '../../utils/vnDate.js';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.jsx';
import Button from '../../components/Button/Button.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import styles from './BudgetAlerts.module.css';

// The fullest budget first; two equally full ones by name
function byFullness(a, b) {
  return b.percent - a.percent || a.category.name.localeCompare(b.category.name);
}

// "Budget alerts" card: every budget of the month, also the ones that are fine. Each one shows what was spent of its
// limit and in percent, what is left (or by how much it is over), a progress bar and its status in words:
// green below 80%, yellow from 80% to 100%, red above 100% (budget.status, worked out by the server).
// It loads its own data, so a failed request never breaks the rest of the dashboard: the card shows a short
// message instead. The card has four states: loading, error, no budgets yet, or the budgets.
// onlyWithBudgets: no card at all until there is a budget to show (a new account already sees the first steps).
export default function BudgetAlerts({ month, onlyWithBudgets = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // null while loading, then the list of budgets of the month
  const { data, loading, error, refresh } = useLoad(() => getBudgets(month), [month]);
  const budgets = loading ? null : data;
  const failed = Boolean(error);
  useLiveRefresh(['budgets', 'transactions', 'categories'], refresh);
  if (onlyWithBudgets && !budgets?.length) return null;

  function renderBudget(budget) {
    const { category, status, spent, amount, remaining, percent } = budget;
    return (
      <li key={budget._id} className={`${styles.item} ${styles[status]}`} data-status={status}>
        <div className={styles.line}>
          <span className={styles.name}>
            <CategoryMark category={category} />
            <span>{category.name}</span>
          </span>
          <span className={styles.status}>{t(`dashboard.budgetStatus.${status}`)}</span>
        </div>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={category.name}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(percent, 100)}
          aria-valuetext={t('budgets.percentUsed', { percent })}
        >
          <span className={styles.bar} style={{ width: `${Math.min(percent, 100)}%` }} />
        </div>
        <div className={styles.line}>
          <span className={styles.amounts}>
            <strong>{formatVnd(spent)}</strong> / {formatVnd(amount)} ({formatPercent(percent)})
          </span>
          <span className={styles.left}>
            {remaining < 0 ? t('budgets.overBy', { amount: formatVnd(-remaining) }) : t('budgets.left', { amount: formatVnd(remaining) })}
          </span>
        </div>
      </li>
    );
  }

  function renderBody() {
    if (failed) return <p className={styles.note}>{t('dashboard.budgetsFailed')}</p>;
    if (budgets === null) return <LoadingState skeleton="rows" count={2}>{t('budgets.loading')}</LoadingState>;

    if (budgets.length === 0) {
      return (
        <div className={styles.invite}>
          <p className={styles.note}>
            {t('dashboard.noBudgets', { month: formatMonth(month) })}
          </p>
          <Button needsNetwork icon="plus" onClick={() => navigate('/budgets')}>
            {t('dashboard.createBudget')}
          </Button>
        </div>
      );
    }

    return <ul className={styles.list}>{[...budgets].sort(byFullness).map(renderBudget)}</ul>;
  }

  return (
    <CollapsibleCard
      id="dashboard.budgetAlerts"
      icon="alert"
      tone="coral"
      title={t('dashboard.budgetAlerts')}
      subtitle={formatMonth(month)}
      actions={
        <Button variant="secondary" size="sm" onClick={() => navigate('/budgets')}>
          {t('dashboard.manageBudgets')}
        </Button>
      }
    >
      {renderBody()}
    </CollapsibleCard>
  );
}
