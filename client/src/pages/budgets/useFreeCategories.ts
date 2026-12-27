import { allCategories, budgetsOf } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';

// What useAnswer gives for the expense categories that have no budget in this month yet: only those can get a new one
export function useFreeCategories(month: string) {
  const categories = useChoices(allCategories);
  const { data: budgets } = useAnswer(budgetsOf(month));
  const taken = new Set(budgets?.map(({ category }) => category._id));
  const free = categories.data && categories.data.filter(({ _id, type }) => type === 'expense' && !taken.has(_id));
  return { ...categories, data: free };
}
