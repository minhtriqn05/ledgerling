import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CalendarTab, { CalendarWords } from './CalendarTab.tsx';
import { getMonthlyReport } from '../../api/reports.ts';
import { getTransactions } from '../../api/transactions.ts';
import { renderInApp } from '../../test/inApp.jsx';

vi.mock('../../api/reports.ts', () => ({ getMonthlyReport: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ getTransactions: vi.fn() }));

// October 2026: 31 days, 10 Oct has 1,000,000 ₫ (400,000 ₫ of it set aside), 3 Oct has 120,000 ₫
function makeReport(noSpendDays = 29) {
  const dailyExpense = Array.from({ length: 31 }, (_, i) => {
    const date = `2026-10-${String(i + 1).padStart(2, '0')}`;
    return { date, total: { '2026-10-10': 1000000, '2026-10-03': 120000 }[date] ?? 0, saving: date === '2026-10-10' ? 400000 : 0 };
  });
  return { month: '2026-10', totals: { income: 0, expense: 1120000, balance: -1120000 }, dailyExpense, noSpendDays };
}

const lunchOn = (day) => ({ _id: day, type: 'expense', amount: 120000, note: `Lunch on ${day}`, date: `${day}T05:00:00.000Z`, category: { _id: 'c1', name: 'Food' } });

const renderTab = (props = {}) => renderInApp(<CalendarTab period="2026-10" {...props} />, '/reports');
const grid = () => screen.getByRole('group', { name: 'Calendar of October 2026' });
const day = (name) => within(grid()).getByRole('button', { name });
const known = () => within(grid()).findByRole('button', { name: /^10 October 2026: spent/ });

// The month is over
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-05T05:00:00.000Z') });
  getMonthlyReport.mockReset().mockResolvedValue(makeReport());
  getTransactions.mockReset().mockImplementation(async ({ from }) => ({ items: [lunchOn(from)], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } }));
});
afterEach(() => vi.useRealTimers());

describe('CalendarTab', () => {
  it('has the days of the month while the report loads, and no amount yet', () => {
    getMonthlyReport.mockReturnValue(new Promise(() => {}));
    renderTab();

    const days = within(grid()).getAllByRole('button');
    expect(days).toHaveLength(31);
    expect(days[9]).toHaveAccessibleName('10 October 2026');
    expect(grid()).not.toHaveTextContent('₫');
    expect(screen.getByText('Loading calendar…')).toBeInTheDocument();
  });

  it('has a button for every day of the month that says its spending and what was set aside', async () => {
    renderTab();

    expect(await known()).toHaveAccessibleName(/^10 October 2026: spent 1,000,000.₫ 400,000.₫ set aside$/);
    expect(day('1 October 2026: no spending')).toBeInTheDocument();
    // The eye sees the day and the short amount
    expect(within(day(/^10 October/)).getByText('1M')).toBeInTheDocument();
    expect(within(grid()).getAllByRole('button')).toHaveLength(31);
    expect(getMonthlyReport).toHaveBeenCalledWith('2026-10');
  });

  it.each([
    ['Monday', undefined, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], 3],
    ['Sunday when the preference says so', 'sunday', ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 4],
  ])('starts the week on %s', async (_name, weekStartsOn, names, before) => {
    renderTab({ weekStartsOn });
    await known();

    const cells = [...grid().children];
    expect(cells.slice(0, 7).map((cell) => cell.textContent)).toEqual(names);
    // 1 October 2026 is a Thursday: so many empty cells come before it
    expect(cells.slice(7).findIndex((cell) => cell.tagName === 'BUTTON')).toBe(before);
    expect(cells[7 + before]).toHaveAccessibleName('1 October 2026: no spending');
  });

  it('shades a day more the more was spent on it', async () => {
    renderTab();
    await known();
    expect(day(/^10 October/).dataset.level).toBe('4');
    expect(day(/^3 October/).dataset.level).toBe('2'); // the lower half of two days with spending
    expect(day(/^1 October/).dataset.level).toBe('0');
  });

  it('marks today, and sets the days after it apart: they are not days without spending', async () => {
    vi.setSystemTime(new Date('2026-10-05T05:00:00.000Z'));
    renderTab();
    await known();

    expect(within(grid()).getByRole('button', { current: 'date' })).toHaveAccessibleName('5 October 2026: no spending');
    expect(day(/^5 October/)).toHaveAttribute('aria-pressed', 'true');
    expect(day('6 October 2026')).toHaveAttribute('data-ahead');
    // A transaction dated ahead counts
    expect(day(/^10 October/)).not.toHaveAttribute('data-ahead');
    expect(day(/^10 October/).dataset.level).toBe('4');
  });

  it('reads the last day with spending first, and then exactly the day that is pressed', async () => {
    renderTab();
    await known();
    expect(await screen.findByText('Lunch on 2026-10-10')).toBeInTheDocument();
    expect(screen.getByTestId('day-total')).toHaveTextContent('1,000,000 ₫');

    await userEvent.click(day(/^3 October/));
    expect(day(/^3 October/)).toHaveAttribute('aria-pressed', 'true');
    expect(day(/^10 October/)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('day-total')).toHaveTextContent('120,000 ₫');
    expect(await screen.findByText('Lunch on 2026-10-03')).toBeInTheDocument();
    expect(getTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-10-03', to: '2026-10-03' }));
  });

  it('shows an error with a retry button', async () => {
    getMonthlyReport.mockReset().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(makeReport());
    renderTab();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await known()).toBeInTheDocument();
  });
});

describe('the head of the calendar', () => {
  it('counts the days without spending', async () => {
    const { unmount } = renderInApp(<CalendarWords period="2026-10" />);
    expect(screen.getByText('…')).toBeInTheDocument();
    expect(await screen.findByText('29 days without spending a đồng.')).toBeInTheDocument();
    unmount();

    getMonthlyReport.mockResolvedValue(makeReport(0));
    renderInApp(<CalendarWords period="2026-09" />);
    await waitFor(() => expect(screen.getByText('Some spending every day.')).toBeInTheDocument());
  });
});
