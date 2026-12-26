import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import DayDetails from './DayDetails.jsx';
import { getTransactions } from '../../api/transactions.js';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/transactions.js', () => ({ getTransactions: vi.fn() }));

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

// Shows where the app navigated to, so a test can check the filtered Transactions address
function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function renderDetails(props = {}) {
  const onClose = vi.fn();
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<DayDetails day="2026-12-24" actual={200000} saving={2000000} onClose={onClose} {...props} />} />
        <Route path="/transactions" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
  return { onClose };
}

// The amount next to "Total expense", "Actually spent" or "Savings" at the top
const amountOf = (label) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;
// The titles of the rows of a list, from top to bottom
const titlesIn = (list) => within(list).getAllByRole('listitem').map((row) => row.querySelector('strong').textContent);

beforeEach(() => {
  getTransactions.mockReset();
});

describe('DayDetails', () => {
  it('shows the total of the day with its two parts', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, setAside, taxi));
    renderDetails();

    // The amounts come with the chart: they are there before the transactions are
    expect(screen.getByRole('region', { name: '24 December 2026' })).toBeInTheDocument();
    expect(screen.getByTestId('day-total')).toHaveTextContent(/^2,200,000 ₫$/);
    expect(amountOf('Total expense')).toBe(screen.getByTestId('day-total'));
    expect(amountOf('Actually spent')).toHaveTextContent(/^200,000 ₫$/);
    expect(amountOf('Savings')).toHaveTextContent(/^2,000,000 ₫$/);
    expect(await screen.findByText('Lunch')).toBeInTheDocument();
  });

  it('says how much was taken back from savings, also when that puts the total below 0', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, { ...setAside, amount: -500000, note: 'Back from the laptop' }));
    renderDetails({ actual: 45000, saving: -500000 });

    expect(screen.getByTestId('day-total')).toHaveTextContent(/^−455,000 ₫$/);
    expect(amountOf('Actually spent')).toHaveTextContent(/^45,000 ₫$/);
    expect(amountOf('Savings')).toHaveTextContent(/^−500,000 ₫$/);
    // It stays with the expenses it lowers, as money that came back
    const row = (await screen.findByText('Back from the laptop')).closest('li');
    expect(within(row).getByText('+500,000 ₫')).toBeInTheDocument();
    expect(screen.queryByText(OTHERS_TITLE)).not.toBeInTheDocument();
  });

  it('asks for the transactions of that day only, as many as the API gives at once', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch));
    renderDetails();
    await screen.findByText('Lunch');

    expect(getTransactions).toHaveBeenCalledTimes(1);
    expect(getTransactions).toHaveBeenCalledWith({ from: '2026-12-24', to: '2026-12-24', limit: 100 });
  });

  it('lists the expenses first, savings too, and then income and debts under a title of their own', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, salary, setAside, loan, taxi));
    renderDetails();

    const title = await screen.findByRole('heading', { name: OTHERS_TITLE });
    const [expenses, others, ...more] = screen.getAllByRole('list');
    expect(more).toEqual([]);
    expect(titlesIn(expenses)).toEqual(['Lunch', 'For the laptop', 'Taxi']);
    expect(titlesIn(others)).toEqual(['Salary', 'Until payday']);
    // The title stands between the two lists
    expect(expenses.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(others) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows each transaction with its category and its amount, without the day that the title already has', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, salary));
    renderDetails();

    await screen.findByText('Lunch');
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]).getByText('Food')).toBeInTheDocument();
    expect(within(rows[0]).getByText('−45,000 ₫')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Work')).toBeInTheDocument();
    expect(within(rows[1]).getByText('+18,500,000 ₫')).toBeInTheDocument();
    for (const row of rows) expect(row).not.toHaveTextContent('24 Dec');
  });

  it('has no title for other transactions on a day with only expenses', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch, taxi));
    renderDetails({ saving: 0 });

    await screen.findByText('Lunch');
    expect(screen.getAllByRole('list')).toHaveLength(1);
    expect(screen.queryByText(OTHERS_TITLE)).not.toBeInTheDocument();
  });

  it('says that a day without anything has no expenses, next to a total of 0', async () => {
    getTransactions.mockResolvedValue(answerWith());
    renderDetails({ actual: 0, saving: 0 });

    expect(await screen.findByText('No expenses on this day.')).toBeInTheDocument();
    expect(screen.getByTestId('day-total')).toHaveTextContent(/^0 ₫$/);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText(OTHERS_TITLE)).not.toBeInTheDocument();
  });

  it('still lists the income and the debts of a day without expenses', async () => {
    getTransactions.mockResolvedValue(answerWith(salary, loan));
    renderDetails({ actual: 0, saving: 0 });

    expect(await screen.findByText('No expenses on this day.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: OTHERS_TITLE })).toBeInTheDocument();
    expect(titlesIn(screen.getByRole('list'))).toEqual(['Salary', 'Until payday']);
  });

  it('opens the Transactions page on that day from "View all"', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch));
    renderDetails();
    await screen.findByText('Lunch');

    await userEvent.click(screen.getByRole('button', { name: 'View all' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/transactions?from=2026-12-24&to=2026-12-24');
  });

  it('closes with the X, which says the day it closes', async () => {
    getTransactions.mockResolvedValue(answerWith(lunch));
    const { onClose } = renderDetails();
    await screen.findByText('Lunch');

    await userEvent.click(screen.getByRole('button', { name: 'Close 24 December 2026' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says that the transactions are loading until the API answers', async () => {
    let answer;
    getTransactions.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderDetails();

    expect(screen.getByRole('status')).toHaveTextContent('Loading the transactions of the day…');
    expect(screen.queryByText('No expenses on this day.')).not.toBeInTheDocument();

    answer(answerWith(lunch));
    expect(await screen.findByText('Lunch')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps the total when the transactions cannot be loaded, and "Try again" asks once more', async () => {
    getTransactions.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(answerWith(lunch));
    renderDetails();

    expect(await screen.findByText('The transactions of this day could not be loaded.')).toBeInTheDocument();
    expect(screen.getByTestId('day-total')).toHaveTextContent(/^2,200,000 ₫$/);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Lunch')).toBeInTheDocument();
    expect(screen.queryByText('The transactions of this day could not be loaded.')).not.toBeInTheDocument();
    expect(getTransactions).toHaveBeenCalledTimes(2);
  });
});
