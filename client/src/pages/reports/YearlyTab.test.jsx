import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import YearlyTab, { YearChart, YearWords } from './YearlyTab.tsx';
import { getYearlyReport } from '../../api/reports.ts';
import { renderInApp } from '../../test/inApp.jsx';

vi.mock('../../api/reports.ts', () => ({ getYearlyReport: vi.fn() }));

// The 12 months of 2026, 0 but for the ones given: { 10: { income, expense, saving } }
function makeReport(filled = {}) {
  const months = Array.from({ length: 12 }, (_, index) => {
    const { saving = 0, income = 0, expense = 0, previousExpense = 0 } = filled[index + 1] ?? {};
    return { month: `2026-${String(index + 1).padStart(2, '0')}`, income, expense, saving, balance: income - expense, previousExpense };
  });
  const sum = (field) => months.reduce((total, month) => total + month[field], 0);
  const top = months.reduce((best, month) => (month.expense > best.expense ? month : best));
  return {
    year: 2026,
    currency: 'VND',
    months,
    totals: { income: sum('income'), expense: sum('expense'), balance: sum('balance') },
    topExpenseMonth: top.expense > 0 ? { month: top.month, expense: top.expense } : null,
  };
}

const renderTab = () => renderInApp(<YearlyTab period="2026" />, '/reports');
const total = (name) => within(screen.getByRole('group', { name: 'The whole year' })).getByText(name).parentElement;

// It is October 2026
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-20T05:00:00.000Z'), toFake: ['Date'] });
  getYearlyReport.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('YearlyTab', () => {
  it('has the names of all its months while the report loads, and no number', () => {
    getYearlyReport.mockReturnValue(new Promise(() => {}));
    renderTab();

    for (const name of ['Spent this year', 'Earned this year', 'Set aside', 'Left over']) expect(total(name)).not.toHaveTextContent(/\d/);
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(13);
    expect(rows[1]).toHaveTextContent(/^Jan$/);
    expect(rows[12]).toHaveTextContent(/^Dec$/);
  });

  it('shows the totals of the year, what they are for each month so far, and the 12 months', async () => {
    getYearlyReport.mockResolvedValue(makeReport({ 9: { income: 18000000, expense: 1100000 }, 10: { income: 20000000, expense: 1250000, saving: 380000 } }));
    renderTab();

    expect(await screen.findByText('38,000,000 ₫')).toBeInTheDocument();
    // Ten months of the year have begun
    expect(total('Earned this year')).toHaveTextContent('About 3.8M a month');
    expect(total('Spent this year')).toHaveTextContent('2,350,000 ₫About 235K a month');
    expect(total('Set aside')).toHaveTextContent('380,000 ₫1% of the income');
    expect(total('Left over')).toHaveTextContent('35,650,000 ₫');
    const rows = () => within(screen.getByRole('table')).getAllByRole('row');
    // The months without anything wait behind a button
    expect(rows()).toHaveLength(3);
    expect(rows()[2]).toHaveTextContent('Oct20,000,000 ₫1,250,000 ₫18,750,000 ₫');
    await userEvent.click(screen.getByRole('button', { name: 'Show 10 months without entries' }));
    expect(rows()).toHaveLength(13);
    expect(rows()[10]).toHaveTextContent('Oct20,000,000 ₫1,250,000 ₫18,750,000 ₫');
    expect(rows()[1]).toHaveTextContent('Jan0 ₫0 ₫0 ₫');
    await userEvent.click(screen.getByRole('button', { name: 'Hide 10 months without entries' }));
    expect(rows()).toHaveLength(3);
    expect(getYearlyReport).toHaveBeenCalledWith('2026');
  });

  it('says so when a year has no income and no expense, with a way to add one', async () => {
    getYearlyReport.mockResolvedValue(makeReport());
    const { lent } = renderTab();

    expect(await screen.findByRole('heading', { name: 'No income or expenses in 2026' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(lent.openEntry).toHaveBeenCalledOnce();
  });

  it('shows the months when they add up to 0: savings set aside in one month and taken back in another', async () => {
    getYearlyReport.mockResolvedValue(makeReport({ 11: { expense: 2000000 }, 12: { expense: -2000000 } }));
    renderTab();

    const december = within(await screen.findByRole('table')).getAllByRole('row')[2];
    expect(december).toHaveTextContent('Dec0 ₫−2,000,000 ₫2,000,000 ₫');
    expect(screen.queryByText(/No income or expenses/)).not.toBeInTheDocument();
  });

  it('shows an error with a retry button', async () => {
    getYearlyReport.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(makeReport({ 1: { income: 5000 } }));
    renderTab();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Jan')).toBeInTheDocument();
    await waitFor(() => expect(total('Earned this year')).toHaveTextContent('5,000 ₫'));
  });
});

describe('the head and the chart of the year', () => {
  it('names the month with the most spending, or that there is nothing in the year', async () => {
    getYearlyReport.mockResolvedValue(makeReport({ 9: { expense: 1100000 }, 10: { expense: 1250000 } }));
    const { unmount } = renderInApp(<YearWords period="2026" />);
    expect(screen.getByText('…')).toBeInTheDocument();
    expect(await screen.findByText('October cost the most, 1,250,000 ₫.')).toBeInTheDocument();
    unmount();

    getYearlyReport.mockResolvedValue(makeReport());
    renderInApp(<YearWords period="2025" />);
    expect(await screen.findByText('No income or expenses in 2025')).toBeInTheDocument();
  });

  it('reads this month first, and compares a month with the one before and with the year before', async () => {
    getYearlyReport.mockResolvedValue(
      makeReport({ 5: { income: 18000000, expense: 3000000 }, 9: { expense: 1100000 }, 10: { income: 20000000, expense: 1250000, previousExpense: 700000 } })
    );
    renderInApp(<YearChart period="2026" />);
    const chart = await screen.findByRole('toolbar', { name: 'Income and expense of each month of 2026' });
    expect(within(chart).getAllByRole('button')).toHaveLength(12);
    await waitFor(() => expect(screen.getByTestId('month-income')).toHaveTextContent('20,000,000 ₫'));
    expect(screen.getByTestId('month-expense')).toHaveTextContent('1,250,000 ₫');
    expect(screen.getByText('Compared to September').parentElement).toHaveTextContent('150K more');
    expect(screen.getByText('The same month in 2025').parentElement).toHaveTextContent('700,000 ₫');

    await userEvent.click(within(screen.getByRole('toolbar')).getAllByRole('button')[4]);
    expect(screen.getByTestId('month-expense')).toHaveTextContent('3,000,000 ₫');
    expect(screen.queryByText('The same month in 2025')).not.toBeInTheDocument();
  });

  it('reads the month with the most spending first in a year that is over', async () => {
    vi.setSystemTime(new Date('2027-02-01T05:00:00.000Z'));
    getYearlyReport.mockResolvedValue(makeReport({ 5: { expense: 3000000 }, 9: { expense: 1100000 } }));
    renderInApp(<YearChart period="2026" />);
    await waitFor(() => expect(screen.getByTestId('month-expense')).toHaveTextContent('3,000,000 ₫'));
  });
});
