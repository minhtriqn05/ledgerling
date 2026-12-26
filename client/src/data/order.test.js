import { describe, expect, it } from 'vitest';
import { budgetsInOrder, categoriesInOrder, debtsInOrder, goalsInOrder } from './order.ts';

const ids = (list) => list.map(({ _id }) => _id);
const day = (text) => `${text}T05:00:00.000Z`;

describe('the orders of the API, for a list that is ahead of it', () => {
  it('categories: by name, whatever the case, without changing the list itself', () => {
    const list = [{ _id: 'b', name: 'transport' }, { _id: 'c', name: 'Zoo' }, { _id: 'a', name: 'Food' }];
    expect(ids(categoriesInOrder(list))).toEqual(['a', 'b', 'c']);
    expect(ids(list)).toEqual(['b', 'c', 'a']);
  });

  it('budgets: by the name of their category', () => {
    const list = [{ _id: 'b', category: { name: 'Transport' } }, { _id: 'a', category: { name: 'Food' } }];
    expect(ids(budgetsInOrder(list))).toEqual(['a', 'b']);
  });

  it('goals: the nearest day first, then the ones without a day, then the reached ones', () => {
    const list = [
      { _id: 'reached', completed: true, deadline: day('2026-12-01') },
      { _id: 'no day', completed: false, deadline: null },
      { _id: 'june', completed: false, deadline: day('2027-06-30') },
      { _id: 'march', completed: false, deadline: day('2027-03-01') },
    ];
    expect(ids(goalsInOrder(list))).toEqual(['march', 'june', 'no day', 'reached']);
  });

  it('debts: the nearest day first, then the ones without a day, then the settled ones', () => {
    const list = [
      { _id: 'settled', status: 'settled', dueDate: day('2026-12-01') },
      { _id: 'no day', status: 'open', dueDate: null },
      { _id: 'late', status: 'open', dueDate: day('2026-11-20') },
    ];
    expect(ids(debtsInOrder(list))).toEqual(['late', 'no day', 'settled']);
  });

  it('one that was just added stands before those of the same day', () => {
    const list = [
      { _id: 'old', status: 'open', dueDate: day('2027-03-01') },
      { _id: 'new-1', status: 'open', dueDate: day('2027-03-01') },
    ];
    expect(ids(debtsInOrder(list))).toEqual(['new-1', 'old']);
  });
});
