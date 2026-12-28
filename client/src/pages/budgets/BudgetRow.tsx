import { useTranslation } from 'react-i18next';
import type { Budget } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { BUDGET_TONES, budgetLeftText } from '../../utils/budgets.ts';
import { formatPercent, formatVnd } from '../../utils/format.ts';
import { lockedWhile } from '../../utils/locked.ts';
import Vnd from '../../components/Amount/Vnd.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Icon, { type IconName } from '../../components/Icon.tsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import styles from './BudgetRow.module.css';

const STATUS_ICONS: Record<Budget['status'], IconName> = { ok: 'check', warning: 'alert', over: 'over' };

// The share that was used. Over the limit the bar is full, and a mark stands where the limit was.
function UsedBar({ percent, status = 'ok', name }: { percent: number; status?: Budget['status']; name: string }) {
  const { t } = useTranslation();
  return (
    <ProgressBar
      className={styles.bar}
      tone={percent > 100 ? 'expense' : BUDGET_TONES[status]}
      percent={Math.min(percent, 100)}
      percentText={t('budgets.percentUsed', { percent })}
      aria-label={name}
    >
      {percent > 100 && <u style={{ left: `${(100 / percent) * 100}%` }} />}
    </ProgressBar>
  );
}

interface BudgetRowProps {
  budget: Shown<Budget>;
  onEdit?: (budget: Budget) => void;
}

// One budget: what it is for, how it is doing in words, the share in percent, the bar, what was spent of the limit and what is left
// of it. budget.status comes from the API: ok (green, below 80%), warning (yellow, 80% to 100%), over (red, above 100%). While it is
// being saved only its limit is known.
// onEdit: the whole row is a button then, which opens its form.
export default function BudgetRow({ budget, onEdit }: BudgetRowProps) {
  const { t } = useTranslation();
  const { category, status, spent, amount, remaining, percent, saving } = budget;
  const Row = onEdit ? 'button' : 'div';

  return (
    <li className={styles.item} data-status={saving ? undefined : status} data-hue={BUDGET_TONES[status ?? 'ok']} data-testid="budget-row" {...lockedWhile(saving)}>
      <Row className={styles.row} {...(onEdit && { type: 'button', 'aria-haspopup': 'dialog', onClick: () => onEdit(budget) })}>
        <CategoryMark category={category} size={52} />
        <span className={styles.words}>
          <b className={styles.name}>{category.name}</b>
          <span className={styles.status}>
            {!saving && (
              <>
                <Icon name={STATUS_ICONS[status]} size={16} />
                {t(`dashboard.budgetStatus.${status}`)}
              </>
            )}
          </span>
          <b className={styles.percent}>{saving ? <Skeleton width="3em" /> : formatPercent(percent)}</b>
          <UsedBar percent={saving ? 0 : percent} status={status} name={category.name} />
          <span className={styles.amounts}>
            <span>
              <Vnd value={spent} /> / {formatVnd(amount)}
            </span>
            <span className={styles.left}>{!saving && budgetLeftText(t, remaining)}</span>
          </span>
        </span>
        {onEdit && (
          <span className={styles.pencil}>
            <Icon name="edit" size={19} />
          </span>
        )}
      </Row>
    </li>
  );
}
