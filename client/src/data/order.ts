import type { Budget, Category, Debt, Goal } from '../api/types.ts';
import { toDateInput } from '../utils/vnDate.ts';
import { isNew } from './patch.ts';

// The orders of the API, for a list that shows a change before the next answer (savedIn in patch.ts). Where two are alike
// they stay as they are.

const sorted = <Item>(compare: (a: Item, b: Item) => number) => (list: Item[]) => [...list].sort(compare);
const byName = (a: string, b: string) => a.localeCompare(b, 'en'); // ignores upper / lower case

export const categoriesInOrder = sorted<Category>((a, b) => byName(a.name, b.name));
export const budgetsInOrder = sorted<Budget>((a, b) => byName(a.category.name, b.category.name));

// Something to be ready by a day: what is still open first, the nearest day first (none: at the end), then what is done.
// Of two alike the newest is first.
const NO_DAY = '9999';
const place = (done: boolean, day: string | null) => (done ? '2' : `1 ${day ? toDateInput(day) : NO_DAY}`);
const byDay = <Item extends { _id: string }>(placeOf: (item: Item) => string) =>
  sorted<Item>((a, b) => placeOf(a).localeCompare(placeOf(b)) || Number(isNew(b)) - Number(isNew(a)));

export const goalsInOrder = byDay<Goal>((goal) => place(goal.completed, goal.deadline));
export const debtsInOrder = byDay<Debt>((debt) => place(debt.status === 'settled', debt.dueDate));
