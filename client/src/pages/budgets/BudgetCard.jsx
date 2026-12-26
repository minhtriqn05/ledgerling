import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { BUDGET_TONES, budgetLeftText } from '../../utils/budgets.js';
import { formatPercent } from '../../utils/format.js';
import Card from '../../components/Card/Card.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import AmountProgress from '../../components/ItemCard/AmountProgress.jsx';
import CardTitle from '../../components/ItemCard/CardTitle.jsx';
import CardTop from '../../components/ItemCard/CardTop.jsx';
import styles from './BudgetCard.module.css';

// One budget in the grid: category icon + name, "spent / amount", a progress bar and a "left / over" line.
// The bar and the last line take their color from budget.status: ok (green, below 80%), warning (yellow, 80% to 100%),
// over (red, above 100%).
export default function BudgetCard({ budget, onEdit, onDelete }) {
  const { t } = useTranslation();
  const titleId = useId();
  const { category, remaining, percent } = budget;
  const { name } = category;

  return (
    <Card className={styles.card} lift saving={budget.saving} data-hue={BUDGET_TONES[budget.status]}>
      <CardTop head={<CardTitle id={titleId} mark={<CategoryMark category={category} size="md" />}>{name}</CardTitle>}>
        <IconButton needsNetwork icon="edit" size={16} label={t('budgets.editName', { name })} onClick={() => onEdit(budget)} />
        <IconButton needsNetwork icon="trash" size={16} label={t('budgets.deleteName', { name })} danger onClick={() => onDelete(budget)} />
      </CardTop>

      <AmountProgress
        titleId={titleId}
        amount={budget.spent}
        total={budget.amount}
        saving={budget.saving}
        percent={Math.min(percent, 100)}
        percentText={t('budgets.percentUsed', { percent })}
      >
        <span className={styles.status}>{budgetLeftText(t, remaining)}</span>
        <span className={styles.percent}>{formatPercent(percent)}</span>
      </AmountProgress>
    </Card>
  );
}
