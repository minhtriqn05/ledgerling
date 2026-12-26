import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage.jsx';
import { getSummary } from '../api/stats.js';
import { getBudgets } from '../api/budgets.js';
import { keepStarted } from '../data/started.js';
import { currentMonth } from '../utils/vnDate.js';

// What the page decides by itself: which of its four states it shows. Its cards have their own tests, so here each one
// only says that it is there; the budget alerts are the real ones, because an account can have budgets before anything else.
vi.mock('../api/stats.js', () => ({ getSummary: vi.fn() }));
vi.mock('../api/budgets.js', () => ({ getBudgets: vi.fn() }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ user: { name: 'Trí' } }) }));
vi.mock('../context/ToastContext.jsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('./dashboard/DashboardHero.jsx', () => ({ default: () => <p>The hero</p> }));
vi.mock('./dashboard/GetStarted.jsx', () => ({ default: () => <p>The first steps</p> }));
vi.mock('./dashboard/RecentTransactions.jsx', () => ({ default: () => <p>The recent transactions</p> }));
vi.mock('./dashboard/SavingsGoals.jsx', () => ({ default: () => <p>The savings</p> }));
vi.mock('./dashboard/SpendingChart.jsx', () => ({ default: () => <p>The chart</p> }));
vi.mock('./dashboard/WalletsCard.jsx', () => ({ default: () => <p>The wallets</p> }));
vi.mock('./dashboard/CategoryDonut.jsx', () => ({ default: () => <p>The ring</p> }));
vi.mock('./reports/InsightsCard.jsx', () => ({ default: () => <p>The insights</p> }));

const NO_MONEY = { balance: 0, saved: 0, available: 0, payable: 0, receivable: 0 };

// GET /api/stats/summary of a month where every total is 0
function makeSummary(overrides = {}) {
  return {
    month: currentMonth(),
    totalIncome: 0,
    totalExpense: 0,
    actualExpense: 0,
    savingExpense: 0,
    balance: 0,
    expenseByCategory: [],
    byMonth: Array.from({ length: 6 }, () => ({ month: currentMonth(), income: 0, expense: 0, saving: 0 })),
    accounts: NO_MONEY,
    hasTransactions: false,
    ...overrides,
  };
}

const FOOD_BUDGET = {
  _id: 'b1',
  category: { _id: 'c1', name: 'Food', color: '#F07D62' },
  month: currentMonth(),
  amount: 2000000,
  spent: 0,
  remaining: 2000000,
  percent: 0,
  status: 'ok',
};

function renderPage() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  getSummary.mockReset();
  getBudgets.mockReset();
  getBudgets.mockResolvedValue([]);
});

describe('DashboardPage: an account without a single transaction', () => {
  it('shows the first steps and how to add a transaction, without the charts', async () => {
    getSummary.mockResolvedValue(makeSummary());
    renderPage();

    expect(await screen.findByText('The first steps')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^No transactions in / })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add transaction' })).toBeInTheDocument();
    for (const card of ['The hero', 'The chart', 'The wallets', 'The recent transactions']) {
      expect(screen.queryByText(card)).not.toBeInTheDocument();
    }
    await waitFor(() => expect(getBudgets).toHaveBeenCalled());
    expect(screen.queryByText('Budget alerts')).not.toBeInTheDocument();
  });

  it('shows its budgets and the money in its wallets already', async () => {
    getSummary.mockResolvedValue(makeSummary({ accounts: { ...NO_MONEY, balance: 10000000, available: 10000000 } }));
    getBudgets.mockResolvedValue([FOOD_BUDGET]);
    renderPage();

    expect(await screen.findByText('Under control')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Food' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('The hero')).toBeInTheDocument();
    expect(screen.getByText('The first steps')).toBeInTheDocument();
  });
});

describe('DashboardPage: an account with transactions', () => {
  it('shows every card, also when all the totals are 0 (a debt borrowed and paid back)', async () => {
    getSummary.mockResolvedValue(makeSummary({ hasTransactions: true }));
    renderPage();

    for (const card of ['The hero', 'The chart', 'The wallets', 'The savings', 'The insights', 'The recent transactions']) {
      expect(await screen.findByText(card)).toBeInTheDocument();
    }
    expect(screen.getByText('Budget alerts')).toBeInTheDocument();
    expect(screen.getByText(/^No expenses in /)).toBeInTheDocument();
    expect(screen.queryByText('The first steps')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^No transactions in / })).not.toBeInTheDocument();
  });

  it('lists the spending by category, the money set aside under the name of the app', async () => {
    getSummary.mockResolvedValue(
      makeSummary({
        hasTransactions: true,
        totalExpense: 3000000,
        expenseByCategory: [
          { categoryId: 'c1', name: 'Tiết kiệm', type: 'saving', color: '#3DB383', total: 2000000 },
          { categoryId: 'c2', name: 'Food', type: 'expense', color: '#F07D62', total: 1000000 },
        ],
      })
    );
    renderPage();

    expect(await screen.findByText('The ring')).toBeInTheDocument();
    expect(screen.getByText('Savings')).toBeInTheDocument();
    expect(screen.queryByText('Tiết kiệm')).not.toBeInTheDocument();
    expect(screen.getByText('67%')).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();
  });

  it('works with an API that does not send hasTransactions yet', async () => {
    const summary = makeSummary({ hasTransactions: undefined });
    summary.byMonth[2].expense = 50000;
    getSummary.mockResolvedValue(summary);
    renderPage();

    expect(await screen.findByText('The chart')).toBeInTheDocument();
  });
});

describe('DashboardPage: while the numbers are on their way', () => {
  beforeEach(() => {
    getSummary.mockReturnValue(new Promise(() => {}));
  });

  it('shows the hero and every card already, so nothing jumps when the numbers come', () => {
    renderPage();

    expect(screen.getByText('Loading dashboard…')).toBeInTheDocument();
    for (const card of ['The hero', 'The chart', 'The wallets', 'The savings', 'The insights', 'The recent transactions']) {
      expect(screen.getByText(card)).toBeInTheDocument();
    }
    expect(screen.queryByText('The first steps')).not.toBeInTheDocument();
    expect(screen.queryByText(/^No expenses in /)).not.toBeInTheDocument();
  });

  it('shows the first steps at once to somebody who has just signed up', () => {
    keepStarted(false);
    renderPage();

    expect(screen.getByText('The first steps')).toBeInTheDocument();
    expect(screen.queryByText('The hero')).not.toBeInTheDocument();
    expect(screen.queryByText('The chart')).not.toBeInTheDocument();
  });
});

describe('DashboardPage: loading and errors', () => {
  it('shows the message and loads again with "Try again"', async () => {
    getSummary.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue(makeSummary({ hasTransactions: true }));
    renderPage();

    expect(screen.getByText('Loading dashboard…')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('The chart')).toBeInTheDocument();
    expect(getSummary).toHaveBeenCalledTimes(2);
  });
});
