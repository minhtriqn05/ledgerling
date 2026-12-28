import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MonthlyTab, { MonthChart, MonthWords } from './MonthlyTab.tsx';
import { getInsights, getMonthlyReport } from '../../api/reports.ts';
import { getSummary } from '../../api/stats.ts';
import { renderInApp } from '../../test/inApp.jsx';

vi.mock('../../api/reports.ts', () => ({ getMonthlyReport: vi.fn(), getInsights: vi.fn() }));
vi.mock('../../api/stats.ts', () => ({ getSummary: vi.fn() }));
// The chart of the days has tests of its own (DailyExpenseChart.test.jsx)
vi.mock('./DailyExpenseChart.tsx', () => ({ default: () => <div>daily chart</div> }));

function makeReport(overrides = {}) {
  return {
    month: '2026-10',
    currency: 'VND',
    totals: { income: 21500000, expense: 1250000, balance: 20250000 },
    previousMonth: '2026-09',
    previousTotals: { income: 18000000, expense: 1100000, balance: 16900000 },
    changes: { income: 19.4, expense: 13.6, balance: 19.8 },
    topCategories: [],
    dailyExpense: [{ date: '2026-10-01', total: 0 }],
    averagePerDay: 40323,
    noSpendDays: 27,
    largestExpense: { _id: 't1', amount: 1000000, note: 'Electricity', date: '2026-10-10T02:00:00.000Z', category: { _id: 'c1', name: 'Bills', icon: null } },
    topTags: [{ tag: 'work', total: 200000, count: 2 }],
    ...overrides,
  };
}

const spent = (categoryId, name, total, previousTotal, type = 'expense') => ({ categoryId, name, icon: 'receipt', total, previousTotal, type });
// GET /api/stats/summary, by month: October cost 1,250,000 of which 200,000 were set aside
const SUMMARIES = {
  '2026-10': {
    byMonth: [
      { month: '2026-09', income: 18000000, expense: 1100000, saving: 0 },
      { month: '2026-10', income: 21500000, expense: 1250000, saving: 200000 },
    ],
    expenseByCategory: [spent('c1', 'Bills', 1000000, 800000), spent('s', 'Savings', 200000, 0, 'saving'), spent('c2', 'Transport', 50000, 0)],
  },
};
const NOTHING = { totals: { income: 0, expense: 0, balance: 0 }, largestExpense: null, topTags: [] };

const renderTab = () => renderInApp(<MonthlyTab period="2026-10" />);
const totals = () => screen.getByRole('group', { name: 'Compared to last month' });
const total = (name) => within(totals()).getByText(name).parentElement;
const bars = () => screen.findAllByTestId('category-total');

beforeEach(() => {
  getMonthlyReport.mockReset().mockResolvedValue(makeReport());
  getInsights.mockReset().mockResolvedValue({ month: '2026-10', insights: [] });
  getSummary.mockReset().mockImplementation(async (month) => SUMMARIES[month]);
});

describe('MonthlyTab', () => {
  it('has its totals while the report loads, without a number and without a word about the month before', () => {
    getMonthlyReport.mockReturnValue(new Promise(() => {}));
    renderTab();

    expect(screen.getByText('Loading report…')).toBeInTheDocument();
    for (const name of ['Income', 'Total expense', 'Income minus expense', 'Average per day, savings included']) {
      expect(total(name)).not.toHaveTextContent(/\d|₫|—|last month/);
    }
  });

  it('shows the three totals with the change from the same period last month, for the balance in money', async () => {
    renderTab();

    expect(await screen.findByText('21,500,000 ₫')).toBeInTheDocument();
    expect(total('Income')).toHaveTextContent('Up 19.4% from the same period last month');
    expect(total('Total expense')).toHaveTextContent('1,250,000 ₫');
    expect(total('Total expense')).toHaveTextContent('Up 13.6% from the same period last month');
    expect(total('Income minus expense')).toHaveTextContent('20,250,000 ₫');
    expect(total('Income minus expense')).toHaveTextContent('Up 3,350,000 ₫ from the same period last month');
    expect(total('Average per day, savings included')).toHaveTextContent('40,323 ₫');
  });

  it('only says so when there was nothing in the same period last month', async () => {
    getMonthlyReport.mockResolvedValue(
      makeReport({ changes: { income: null, expense: null, balance: null }, previousTotals: { income: 0, expense: 0, balance: 0 } })
    );
    renderTab();
    expect(await screen.findAllByText('Nothing in the same period last month')).toHaveLength(3);
  });

  it('lists what each category cost with its share and what it was in the same days before; savings are no spending', async () => {
    renderTab();
    const [bills, transport, ...more] = await bars();
    expect(bills).toHaveTextContent(/200,000.₫ more than the same period last month/);

    expect(more).toEqual([]);
    expect(bills).toHaveTextContent('Bills 1,000,000 ₫');
    expect(bills).toHaveTextContent('95% of the spending');
    expect(bills).toHaveAttribute('href', '/transactions?month=2026-10&kind=expense&category=c1');
    expect(transport).toHaveTextContent('Transport 50,000 ₫');
    expect(transport).toHaveTextContent('nothing in the same period last month');
    expect(screen.getByRole('link', { name: /#work/ })).toHaveTextContent('2 transactions, 200,000 ₫');
  });

  it('shows an empty state for a month without transactions, with a way to add one', async () => {
    getMonthlyReport.mockResolvedValue(makeReport(NOTHING));
    const { lent } = renderTab();

    expect(await screen.findByText('No income or expenses in October 2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(lent.openEntry).toHaveBeenCalledOnce();
  });

  it('shows the report when savings taken back make up for exactly what was spent', async () => {
    // No income, and an expense of 0: 1,000,000 was spent and 1,000,000 taken back from a savings goal
    getMonthlyReport.mockResolvedValue(makeReport({ totals: { income: 0, expense: 0, balance: 0 } }));
    renderTab();

    expect(await screen.findByRole('link', { name: /#work/ })).toBeInTheDocument();
    expect(totals()).toBeInTheDocument();
    expect(screen.queryByText(/No income or expenses/)).not.toBeInTheDocument();
  });

  it('copes with a month that has income but no expenses', async () => {
    getSummary.mockResolvedValue({ byMonth: [], expenseByCategory: [] });
    getMonthlyReport.mockResolvedValue(makeReport({ ...NOTHING, totals: { income: 1000000, expense: 0, balance: 1000000 }, averagePerDay: 0 }));
    renderTab();

    expect((await screen.findAllByText('1,000,000 ₫')).length).toBe(2);
    expect(total('Total expense')).toHaveTextContent('0 ₫');
    for (const name of ['Where the money went', 'Top tags']) expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument();
  });

  it('shows an error with a retry button', async () => {
    getMonthlyReport.mockReset().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(makeReport());
    renderTab();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('21,500,000 ₫')).toBeInTheDocument();
  });
});

describe('the head of the month', () => {
  it('waits with "…", then names the category that took the most of what was really spent', async () => {
    renderInApp(<MonthWords period="2026-10" />);
    expect(screen.getByText('…')).toBeInTheDocument();
    expect(await screen.findByText('Bills took the most, 95% of the spending.')).toBeInTheDocument();
  });

  it('says that nothing was spent', async () => {
    getSummary.mockResolvedValue({ byMonth: [], expenseByCategory: [] });
    renderInApp(<MonthWords period="2026-10" />);
    expect(await screen.findByText('No expenses')).toBeInTheDocument();
  });
});

describe('MonthChart', () => {
  it('reads the month first, and any other one that is pressed', async () => {
    renderInApp(<MonthChart period="2026-10" />);
    // The place of the chart is there before its columns
    const chart = () => screen.getByRole('toolbar', { name: 'Expense of the six months up to October 2026' });
    await vi.waitFor(() => expect(screen.getByTestId('month-income')).toHaveTextContent('21,500,000 ₫'));
    expect(screen.getByTestId('month-expense')).toHaveTextContent('1,250,000 ₫');
    expect(screen.getByText('Compared to September').parentElement).toHaveTextContent('150K more');

    await userEvent.click(within(chart()).getAllByRole('button').at(-2));
    expect(screen.getByTestId('month-income')).toHaveTextContent('18,000,000 ₫');
    expect(screen.getByTestId('month-left')).toHaveTextContent('16,900,000 ₫');
  });
});
