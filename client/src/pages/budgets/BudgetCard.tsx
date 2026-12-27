import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { Budget } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { BUDGET_TONES, budgetLeftText } from '../../utils/budgets.ts';
import { formatPercent } from '../../utils/format.ts';
import Card from '../../components/Card/Card.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import AmountProgress from '../../components/ItemCard/AmountProgress.tsx';
import CardTools from '../../components/ItemCard/CardTools.tsx';
import CardTitle from '../../components/ItemCard/CardTitle.tsx';
import CardTop from '../../components/ItemCard/CardTop.tsx';
import styles from './BudgetCard.module.css';

interface BudgetCardProps {
  budget: Shown<Budget>;
  onEdit: (budget: Budget) => void;
  onDelete: (budget: Budget) => void;
}

// One budget in the grid: category icon + name, "spent / amount", a progress bar and a "left / over" line.
// The bar and the last line take their color from budget.status: ok (green, below 80%), warning (yellow, 80% to 100%),
// over (red, above 100%).
export default function BudgetCard({ budget, onEdit, onDelete }: BudgetCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { category, remaining, percent } = budget;
  const { name } = category;

  return (
    <Card data-tools className={styles.card} lift saving={budget.saving} data-hue={BUDGET_TONES[budget.status]}>
      <CardTop head={<CardTitle id={titleId} mark={<CategoryMark category={category} size="md" />}>{name}</CardTitle>}>
        <CardTools
          name={name}
          size={16}
          tools={[
            { icon: 'edit', text: t('common.edit'), label: t('budgets.editName', { name }), needsNetwork: true, onClick: () => onEdit(budget) },
            { icon: 'trash', text: t('common.delete'), label: t('budgets.deleteName', { name }), danger: true, needsNetwork: true, onClick: () => onDelete(budget) },
          ]}
        />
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
