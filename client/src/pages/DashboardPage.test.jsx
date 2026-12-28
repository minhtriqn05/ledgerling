import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DashboardPage from './DashboardPage.tsx';
import { getSummary } from '../api/stats.ts';
import { markChanged } from '../data/changes.ts';
import { keepStarted } from '../data/started.ts';
import { renderInApp } from '../test/inApp.jsx';
import { currentMonth } from '../utils/vnDate.ts';

// What the page decides by itself: which of its states it shows. Its parts have their own tests, so here each one only says that it
// is there.
vi.mock('../api/stats.ts', () => ({ getSummary: vi.fn() }));
vi.mock('../context/AuthContext.tsx', () => ({ useAuth: () => ({ user: { _id: 'u1', name: 'Trí' } }) }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('./dashboard/GetStarted.tsx', () => ({ default: () => <p>The first steps</p> }));
vi.mock('./dashboard/RecentTransactions.tsx', () => ({ default: () => <p>The recent transactions</p> }));
vi.mock('./dashboard/MonthNumbers.tsx', () => ({ default: () => <p>The month</p> }));
vi.mock('./dashboard/MonthBudgets.tsx', () => ({ default: () => <p>The budgets</p> }));
vi.mock('./dashboard/OpenGoals.tsx', () => ({ default: () => <p>The savings</p> }));
vi.mock('./dashboard/SpendingChart.tsx', () => ({ default: () => <p>The chart</p> }));
vi.mock('./dashboard/MoneyPlaces.tsx', () => ({ default: () => <p>The wallets</p> }));

const PARTS = ['The month', 'The chart', 'The budgets', 'The recent transactions', 'The savings', 'The wallets'];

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

const renderPage = () => renderInApp(<DashboardPage />);

beforeEach(() => {
  getSummary.mockReset();
  localStorage.clear();
});

describe('DashboardPage: an account without a single transaction', () => {
  it('shows the first steps and what can be used, without the numbers of a month', async () => {
    getSummary.mockResolvedValue(makeSummary({ accounts: { ...NO_MONEY, balance: 10000000, available: 10000000 } }));
    renderPage();

    expect(await screen.findByText('The first steps')).toBeInTheDocument();
    expect(screen.getByText('Hello Trí')).toBeInTheDocument();
    expect(await screen.findByTestId('stat-available')).toHaveTextContent('10,000,000 ₫');
    for (const part of PARTS) expect(screen.queryByText(part)).not.toBeInTheDocument();
  });

  it('keeps the steps open above the first numbers, until they are closed', async () => {
    getSummary.mockResolvedValue(makeSummary());
    const first = renderPage();
    await screen.findByText('The first steps');
    first.unmount();

    getSummary.mockResolvedValue(makeSummary({ hasTransactions: true }));
    await act(async () => void markChanged(['transactions']));
    renderPage();
    expect(await screen.findByText('The chart')).toBeInTheDocument();
    expect(screen.getByText('The first steps')).toBeInTheDocument();
  });
});

describe('DashboardPage: an account with transactions', () => {
  it('shows every part, also when all the totals are 0 (a debt borrowed and paid back)', async () => {
    getSummary.mockResolvedValue(makeSummary({ hasTransactions: true }));
    renderPage();

    await waitFor(() => expect(screen.queryByText('Loading dashboard…')).not.toBeInTheDocument());
    for (const part of PARTS) expect(screen.getByText(part)).toBeInTheDocument();
    expect(screen.queryByText('The first steps')).not.toBeInTheDocument();
  });

  it('leads with the money that can be used, next to what is set aside and what is really there', async () => {
    getSummary.mockResolvedValue(makeSummary({ hasTransactions: true, accounts: { ...NO_MONEY, balance: 12200000, saved: 2500000, available: 9700000 } }));
    renderPage();

    expect(await screen.findByTestId('stat-available')).toHaveTextContent('9,700,000 ₫');
    expect(screen.getByTestId('stat-saved')).toHaveTextContent('2,500,000 ₫');
    expect(screen.getByTestId('stat-saved').closest('div')).toHaveTextContent('Set aside');
    expect(screen.getByTestId('stat-balance')).toHaveTextContent('12,200,000 ₫');
    expect(screen.getByTestId('stat-balance').closest('div')).toHaveTextContent('Actual balance');
    expect(screen.queryByText('Available now')).not.toBeInTheDocument();
  });

  it('says "now" beside the money while the numbers of another month are shown', async () => {
    getSummary.mockImplementation(async (month) => makeSummary({ month, hasTransactions: true }));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Previous month' }));
    expect(await screen.findByText('Available now')).toBeInTheDocument();
  });

  it('works with an API that does not send hasTransactions yet', async () => {
    const summary = makeSummary({ hasTransactions: undefined });
    summary.byMonth[2].expense = 50000;
    getSummary.mockResolvedValue(summary);
    keepStarted(false);
    renderPage();

    expect(await screen.findByText('The chart')).toBeInTheDocument();
  });
});

describe('DashboardPage: while the numbers are on their way', () => {
  beforeEach(() => {
    getSummary.mockReturnValue(new Promise(() => {}));
  });

  it('shows every part already, so nothing jumps when the numbers come, and no number', () => {
    renderPage();

    expect(screen.getByText('Loading dashboard…')).toBeInTheDocument();
    for (const part of PARTS) expect(screen.getByText(part)).toBeInTheDocument();
    expect(screen.getByRole('banner')).not.toHaveTextContent(/[\d₫]/);
    expect(screen.queryByText('The first steps')).not.toBeInTheDocument();
  });

  it('shows the first steps at once to somebody who has just signed up', () => {
    keepStarted(false);
    renderPage();

    expect(screen.getByText('The first steps')).toBeInTheDocument();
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
