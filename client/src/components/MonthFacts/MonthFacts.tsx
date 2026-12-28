import { useTranslation } from 'react-i18next';
import type { Summary } from '../../api/types.ts';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { formatMonthInside } from '../../utils/vnDate.ts';
import Facts, { Fact } from '../Facts/Facts.tsx';

export type Month = Pick<Summary['byMonth'][number], 'month' | 'income' | 'expense'> & { saving?: number; previousExpense?: number };

// Next to a chart of months: what came in and went out in the chosen one, what was left of it, and how its spending differs from the
// month before, when the chart has that one. previousExpense: what the same month cost a year earlier.
export default function MonthFacts({ months, month }: { months: Month[]; month: string }) {
  const { t } = useTranslation();
  const index = months.findIndex((other) => other.month === month);
  const { income, expense, previousExpense }: Omit<Month, 'month'> = months[index] ?? { income: 0, expense: 0 };
  const before = months[index - 1];
  const more = before ? expense - before.expense : 0;
  return (
    <Facts>
      <Fact name={t('common.income')} tone="income" testId="month-income">
        {formatVnd(income)}
      </Fact>
      <Fact name={t('common.totalExpense')} testId="month-expense">
        {formatVnd(expense)}
      </Fact>
      <Fact name={t(income >= expense ? 'monthFacts.left' : 'monthFacts.missing')} testId="month-left">
        {formatVnd(Math.abs(income - expense))}
      </Fact>
      {before && (
        <Fact name={t('monthFacts.comparedTo', { month: formatMonthInside(before.month) })}>
          {t(more < 0 ? 'monthFacts.less' : 'monthFacts.more', { amount: formatCompact(Math.abs(more)) })}
        </Fact>
      )}
      {Boolean(previousExpense) && (
        <Fact name={t('monthFacts.yearBefore', { year: Number(month.slice(0, 4)) - 1 })}>{formatVnd(previousExpense!)}</Fact>
      )}
    </Facts>
  );
}
