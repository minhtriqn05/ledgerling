import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import YearlyTab from './YearlyTab.tsx';
import { getYearlyReport } from '../../api/reports.ts';

vi.mock('../../api/reports.ts', () => ({ getYearlyReport: vi.fn() }));
// The chart has tests of its own (ReportCharts.test.jsx)
vi.mock('./ReportCharts.tsx', () => ({ YearlyChart: () => <div>yearly chart</div>, YearlyLegend: () => null }));

// The 12 months of 2026, 0 but for the ones given: { 10: { income, expense } }
function makeReport(filled = {}) {
  const months = Array.from({ length: 12 }, (_, index) => {
    const { income = 0, expense = 0 } = filled[index + 1] ?? {};
    return { month: `2026-${String(index + 1).padStart(2, '0')}`, income, expense, balance: income - expense };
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

// The dialog of Quick add belongs to the layout around the page
const openQuickAdd = vi.fn();

function renderTab() {
  return render(
    <MemoryRouter initialEntries={['/reports']}>
      <Routes>
        <Route element={<Outlet context={{ openQuickAdd }} />}>
          <Route path="/reports" element={<YearlyTab year="2026" />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  getYearlyReport.mockReset();
});

describe('YearlyTab', () => {
  it('has the names of all its months while the report loads, and no number', () => {
    getYearlyReport.mockReturnValue(new Promise(() => {}));
    renderTab();

    expect(screen.getByRole('region', { name: 'Totals for 2026' })).toHaveTextContent(/^Total incomeTotal expenseIncome minus expense$/);
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(13);
    expect(rows[1]).toHaveTextContent(/^Jan$/);
    expect(rows[12]).toHaveTextContent(/^Dec$/);
    expect(screen.getByText('Highest-spending month:').parentElement).toHaveTextContent(/^Highest-spending month:$/);
  });

  it('shows the totals of the year, the month with the most spending and the 12 months', async () => {
    getYearlyReport.mockResolvedValue(makeReport({ 9: { income: 18000000, expense: 1100000 }, 10: { income: 20000000, expense: 1250000 } }));
    renderTab();

    const totals = await screen.findByRole('region', { name: 'Totals for 2026' });
    expect(within(totals).getByText('38,000,000 ₫')).toBeInTheDocument();
    expect(within(totals).getByText('2,350,000 ₫')).toBeInTheDocument();
    expect(within(totals).getByText('35,650,000 ₫')).toBeInTheDocument();
    expect(screen.getByText('Highest-spending month:').parentElement).toHaveTextContent('October1,250,000 ₫');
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
    renderTab();

    expect(await screen.findByRole('heading', { name: 'No income or expenses in 2026' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
    expect(openQuickAdd).toHaveBeenCalled();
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
    expect(await screen.findByRole('region', { name: 'Totals for 2026' })).toBeInTheDocument();
  });
});
