import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DayList from './DayList.tsx';
import { getTransactions } from '../../api/transactions.ts';
import { renderInApp } from '../../test/inApp.jsx';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/transactions.ts', () => ({ getTransactions: vi.fn() }));

const OTHERS_TITLE = 'Other transactions of the day (not in the total)';

// Transactions of 24 December 2026 as the API returns them. Every kind has its own category.
const at = (time) => `2026-12-24T${time}:00.000Z`;
const lunch = {
  _id: 't1',
  type: 'expense',
  amount: 45000,
  note: 'Lunch',
  date: at('05:30'),
  category: { _id: 'c1', name: 'Food', color: '#F07D62', type: 'expense' },
};
const taxi = {
  _id: 't2',
  type: 'expense',
  amount: 155000,
  note: 'Taxi',
  date: at('01:00'),
  category: { _id: 'c2', name: 'Transport', color: '#4A9FE3', type: 'expense' },
};
const setAside = {
  _id: 't3',
  type: 'expense',
  amount: 2000000,
  note: 'For the laptop',
  date: at('03:00'),
  goal: { _id: 'g1', name: 'Laptop', color: '#4A9FE3' },
  category: { _id: 'c3', name: 'Savings', color: '#3DB383', type: 'saving' },
};
const salary = {
  _id: 't4',
  type: 'income',
  amount: 18500000,
  note: 'Salary',
  date: at('04:00'),
  category: { _id: 'c4', name: 'Work', color: '#3DB383', type: 'income' },
};
const loan = {
  _id: 't5',
  type: 'debt',
  debtKind: 'lend',
  debt: { _id: 'd1', person: 'Anh Nam', kind: 'lend', dueDate: null },
  amount: 600000,
  note: 'Until payday',
  date: at('02:00'),
  category: { _id: 'c5', name: 'Lend', color: '#F2B84B', type: 'debt', debtKind: 'lend' },
};

// One page of GET /api/transactions, the newest first
function answerWith(...items) {
  return { items, meta: { page: 1, limit: 100, total: items.length, totalPages: Math.min(items.length, 1) } };
}

const renderDay = (props) => renderInApp(<DayList day="2026-12-24" {...props} />);
// The titles of the rows of a list, from top to bottom
const titlesIn = (list) => within(list).getAllByRole('button').map((row) => row.querySelector('span').textContent);

beforeEach(() => getTransactions.mockReset());

describe('DayList', () => {
  it('asks for the transactions of that day only, as many as the API gives at once', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch));
    renderDay();
    expect(await screen.findByText('Lunch')).toBeInTheDocument();
    expect(getTransactions).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-24', to: '2026-12-24', limit: 100 });
  });

  it('names the day and its total where no chart beside it does', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, taxi));
    const { unmount } = renderDay({ total: -455000 });
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('24');
    expect(screen.getByTestId('day-total')).toHaveTextContent(/^−455,000 ₫$/);
    unmount();
    renderDay();
    expect(screen.queryByTestId('day-total')).not.toBeInTheDocument();
  });

  it('lists the expenses first, savings too, and then income and debts under a title of their own', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, salary, setAside, loan, taxi));
    renderDay();

    const title = await screen.findByRole('heading', { name: OTHERS_TITLE });
    const [expenses, others, ...more] = screen.getAllByRole('list');
    expect(more).toEqual([]);
    expect(titlesIn(expenses)).toEqual(['Lunch', 'For the laptop', 'Taxi']);
    expect(titlesIn(others)).toEqual(['Salary', 'Until payday']);
    // The title stands between the two lists
    expect(expenses.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(others) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has a sign only on money that came in, and in the list where both ways are', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, { ...setAside, amount: -500000, note: 'Back from the laptop' }, salary, loan));
    renderDay();
    const amountOf = (note) => screen.getByText(note).closest('button').querySelector('b').textContent.replace(/\s/g, ' ');
    await screen.findByText('Lunch');
    expect(amountOf('Lunch')).toBe('45,000 ₫');
    // It stays with the expenses it lowers, as money that came back
    expect(amountOf('Back from the laptop')).toBe('+500,000 ₫');
    expect(amountOf('Salary')).toBe('+18,500,000 ₫');
    expect(amountOf('Until payday')).toBe('−600,000 ₫');
  });

  it('opens the details of the one that is pressed', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch));
    const { lent } = renderDay();
    await userEvent.click(await screen.findByRole('button', { name: /Lunch/ }));
    expect(lent.openDetails).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ _id: 't1' }));
  });

  it('says that nothing was spent, and still lists the income and the debts of that day', async () => {
    getTransactions.mockResolvedValue(answerWith(salary, loan));
    renderDay({ day: '2026-01-24' });
    expect(await screen.findByText('Not a đồng spent.')).toBeInTheDocument();
    expect(titlesIn(screen.getByRole('list'))).toEqual(['Salary', 'Until payday']);
  });

  it('says that a day is still to come', async () => {
    getTransactions.mockResolvedValue(answerWith());
    renderDay({ day: '2099-12-24' });
    expect(await screen.findByText('This day is still to come.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('says that the transactions are loading until the API answers, and asks nothing while the chart is waiting', async () => {
    let answer;
    getTransactions.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { unmount } = renderDay({ waiting: true });
    expect(screen.getByRole('status')).toHaveTextContent('Loading the transactions of the day…');
    expect(getTransactions).not.toHaveBeenCalled();
    unmount();

    renderDay();
    expect(screen.queryByText('Not a đồng spent.')).not.toBeInTheDocument();
    answer(answerWith(lunch));
    expect(await screen.findByText('Lunch')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps the total when the transactions cannot be loaded, and "Try again" asks once more', async () => {
    getTransactions.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(answerWith(lunch));
    renderDay({ total: 2200000 });

    expect(await screen.findByText('The transactions of this day could not be loaded.')).toBeInTheDocument();
    expect(screen.getByTestId('day-total')).toHaveTextContent(/^2,200,000 ₫$/);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Lunch')).toBeInTheDocument();
    expect(getTransactions).toHaveBeenCalledTimes(2);
  });
});
