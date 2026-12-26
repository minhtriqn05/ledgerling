import { toDateInput } from '../utils/vnDate.js';
import { isNew } from './patch.js';

// The orders of the API, for a list that shows a change before the next answer (savedIn in patch.js). Where two are alike
// they stay as they are.

const sorted = (compare) => (list) => [...list].sort(compare);
const byName = (a, b) => a.localeCompare(b, 'en'); // ignores upper / lower case

export const categoriesInOrder = sorted((a, b) => byName(a.name, b.name));
export const budgetsInOrder = sorted((a, b) => byName(a.category.name, b.category.name));

// Something to be ready by a day: what is still open first, the nearest day first (none: at the end), then what is done.
// Of two alike the newest is first.
const NO_DAY = '9999';
const place = (done, day) => (done ? '2' : `1 ${day ? toDateInput(day) : NO_DAY}`);
const byDay = (placeOf) => sorted((a, b) => placeOf(a).localeCompare(placeOf(b)) || Number(isNew(b)) - Number(isNew(a)));

export const goalsInOrder = byDay((goal) => place(goal.completed, goal.deadline));
export const debtsInOrder = byDay((debt) => place(debt.status === 'settled', debt.dueDate));
