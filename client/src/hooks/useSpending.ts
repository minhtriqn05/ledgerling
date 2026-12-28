import { summaryOf } from '../data/queries.ts';
import { useAnswer } from '../data/useAnswer.ts';

// What was spent on each category in a month, the largest first and next to what it was in the same days of the month before, and all of it together.
// Money that was set aside is no spending. totals is undefined until it is known.
export function useSpending(month: string) {
  const { data: summary } = useAnswer(summaryOf(month));
  const spending = summary?.expenseByCategory.filter(({ type }) => type === 'expense');
  // Without anything in those days there is nothing to compare with
  const isCompared = spending?.some(({ previousTotal }) => previousTotal > 0);
  const totals = spending?.map((one) => ({ ...one, previous: isCompared ? one.previousTotal : undefined }));
  return { summary, totals, spent: totals?.reduce((sum, { total }) => sum + total, 0) ?? 0 };
}
