import { Trans, useTranslation } from 'react-i18next';
import type { Budget, Category } from '../../api/types.ts';
import { currentMonth, daysLeftInMonth, formatMonth, formatMonthInside, shiftMonth } from '../../utils/vnDate.ts';
import { formatVnd } from '../../utils/format.ts';
import Button from '../../components/Button/Button.tsx';
import CategoryTiles from '../../components/CategoryTiles/CategoryTiles.tsx';
import Changing from '../../components/Changing/Changing.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import BudgetRows from './BudgetRows.tsx';
import { leftWithin } from './leftWithin.ts';
import type { useBudgets } from './useBudgets.ts';
import { useFreeCategories } from './useFreeCategories.ts';

const ROUND_TO = 1000;

interface BudgetListProps {
  budgets: ReturnType<typeof useBudgets>;
  onAdd: (category?: Category) => void;
  onEdit: (budget: Budget) => void;
}

// "From now on, less than 120.000đ a day is right." Only while the month goes on, and while there is something left.
function PerDay({ list }: { list: BudgetListProps['budgets']['list'] }) {
  const days = daysLeftInMonth();
  const perDay = days > 0 ? Math.floor(leftWithin(list) / days / ROUND_TO) * ROUND_TO : 0;
  if (perDay === 0) return null;
  return <Trans i18nKey="budgets.perDay" values={{ amount: formatVnd(perDay) }} components={{ b: <b /> }} />;
}

// The arrows to another month, and the button that adds a limit
function Actions({ budgets, onAdd }: Omit<BudgetListProps, 'onEdit'>) {
  const { t } = useTranslation();
  const { month, setMonth } = budgets;
  return (
    <>
      <IconButton icon="chevronLeft" size={22} label={t('picker.previousMonth')} onClick={() => setMonth(shiftMonth(month, -1))} />
      <IconButton icon="chevronRight" size={22} label={t('picker.nextMonth')} onClick={() => setMonth(shiftMonth(month, 1))} />
      <Button needsNetwork size="sm" icon="plus" aria-label={`${t('common.add')}: ${t('budgets.add')}`} onClick={() => onAdd()} disabled={budgets.loading || Boolean(budgets.error)}>
        {t('common.add')}
      </Button>
    </>
  );
}

function Limits({ budgets, onAdd, onEdit }: BudgetListProps) {
  const { t } = useTranslation();
  const { copying } = budgets;
  if (budgets.loading) return <LoadingState skeleton="rows" count={5} height="98px">{t('budgets.loading')}</LoadingState>;
  if (budgets.error) return <ErrorState message={budgets.error} onRetry={budgets.reload} />;
  if (budgets.list.length > 0) {
    return (
      <Changing busy={budgets.changing}>
        <BudgetRows budgets={budgets.list} onEdit={onEdit} />
      </Changing>
    );
  }
  return (
    <EmptyState object="jar" title={t('budgets.noneInMonth', { month: formatMonth(budgets.shown) })} text={t('budgets.emptyText')}>
      <Button needsNetwork size="sm" icon="plus" onClick={() => onAdd()} disabled={copying}>
        {t('budgets.add')}
      </Button>
      <Button needsNetwork size="sm" variant="secondary" onClick={budgets.copyLastMonth} disabled={copying}>
        {copying ? t('budgets.copying') : t('budgets.copyFromLast')}
      </Button>
    </EmptyState>
  );
}

// The limits of the month, and the categories that have none yet. budgets: what useBudgets gives.
export default function BudgetList({ budgets, onAdd, onEdit }: BudgetListProps) {
  const { t } = useTranslation();
  const { shown, list, month } = budgets;
  const { data: free } = useFreeCategories(month);
  const ready = !budgets.loading && !budgets.error;
  const isNow = shown === currentMonth();
  // While the limits load, a sentence of the same length keeps its place
  const place = (
    <span style={{ visibility: 'hidden' }} aria-hidden="true">
      {t('budgets.perDay', { amount: formatVnd(100000) }).replace(/<\/?b>/g, '')}
    </span>
  );

  return (
    <>
      <SideSection
        title={t('budgets.limitsOf', { month: formatMonthInside(shown) })}
        text={isNow && (budgets.loading ? place : ready && list.length > 0 && <PerDay list={list} />)}
        actions={<Actions budgets={budgets} onAdd={onAdd} />}
      >
        <Limits budgets={budgets} onAdd={onAdd} onEdit={onEdit} />
      </SideSection>
      {ready && free && free.length > 0 && (
        <SideSection title={t('budgets.notSet')} text={t('budgets.notSetText')}>
          <CategoryTiles categories={free} onPress={onAdd} />
        </SideSection>
      )}
    </>
  );
}
