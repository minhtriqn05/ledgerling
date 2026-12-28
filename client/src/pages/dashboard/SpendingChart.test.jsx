import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import SpendingChart from './SpendingChart.tsx';
import { getDaily } from '../../api/stats.ts';
import { getTransactions } from '../../api/transactions.ts';
import { markChanged } from '../../data/changes.ts';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/stats.ts', () => ({ getDaily: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ getTransactions: vi.fn() }));

// The last 6 months of GET /api/stats/summary, up to the month of the Dashboard
const byMonth = [
  { month: '2026-07', income: 9000000, expense: 1000000, saving: 0 },
  { month: '2026-08', income: 9000000, expense: 2000000, saving: 0 },
  { month: '2026-09', income: 9000000, expense: 3000000, saving: 0 },
  { month: '2026-10', income: 9000000, expense: 4000000, saving: 500000 },
  { month: '2026-11', income: 9000000, expense: 5000000, saving: 500000 },
  { month: '2026-12', income: 9000000, expense: 2050000, saving: 1500000 },
];

// The answer of GET /api/stats/daily: every day of the month, 0 and 0 for a day that is not in `spending`
function makeMonth(month, spending = {}) {
  const [year, number] = month.split('-').map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const days = Array.from({ length: count }, (_, index) => ({
    date: `${month}-${String(index + 1).padStart(2, '0')}`,
    actual: 0,
    saving: 0,
    ...spending[index + 1],
  }));
  return { month, currency: 'VND', days };
}

// December: 550,000 spent, and 1,500,000 in savings (2,000,000 set aside and 500,000 taken back). November: 70,000 spent.
const answers = {
  '2026-12': makeMonth('2026-12', { 2: { actual: 200000, saving: 2000000 }, 5: { actual: 350000 }, 9: { saving: -500000 } }),
  '2026-11': makeMonth('2026-11', { 30: { actual: 70000 } }),
};

// What the API has for the details of a day: one transaction, with the day in its note
const lunchOn = (day) => ({
  _id: day,
  type: 'expense',
  amount: 200000,
  note: `Lunch on ${day}`,
  date: `${day}T05:00:00.000Z`,
  category: { _id: 'c1', name: 'Food', color: '#F07D62' },
});

function renderChart(month = '2026-12') {
  const page = (shown) => {
    const element = <SpendingChart month={shown} byMonth={byMonth} />;
    const router = createMemoryRouter([{ element: <Outlet context={{}} />, children: [{ path: '*', element }] }]);
    return <RouterProvider key={shown} router={router} />;
  };
  const view = render(page(month));
  return { user: userEvent.setup(), showMonth: (next) => view.rerender(page(next)), ...view };
}

const findDays = (month) => screen.findByRole('toolbar', { name: `Spending on each day of ${month}` });
const months = () => screen.queryByRole('toolbar', { name: 'Expense of the last 6 months' });
const column = (key) => document.querySelector(`[data-key="${key}"]`);
const read = () => ['total', 'actual', 'saving'].map((part) => screen.getByTestId(`spending-${part}`).textContent.replace(/\s/g, ' '));
const listed = () => screen.getByTestId('day-list').dataset.day;

// It is 10 December 2026
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-10T05:00:00.000Z'), toFake: ['Date'] });
  localStorage.clear(); // the choice between the two charts is kept there
  getDaily.mockReset().mockImplementation(async (month) => answers[month] ?? makeMonth(month));
  getTransactions.mockReset().mockImplementation(async ({ from }) => ({ items: [lunchOn(from)], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } }));
});
afterEach(() => vi.useRealTimers());

describe('SpendingChart', () => {
  it('starts with the days of the month, and reads today', async () => {
    renderChart();
    expect(within(await findDays('December 2026')).getAllByRole('button')).toHaveLength(31);
    expect(screen.getByRole('heading', { name: 'Which days the money went' })).toBeInTheDocument();
    expect(getDaily).toHaveBeenCalledExactlyOnceWith('2026-12');
    expect(column('2026-12-10')).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('Lunch on 2026-12-10')).toBeInTheDocument();
  });

  it('reads the last day with spending in a month that is over', async () => {
    renderChart('2026-11');
    expect(within(await findDays('November 2026')).getAllByRole('button')).toHaveLength(30);
    expect(await screen.findByText('Lunch on 2026-11-30')).toBeInTheDocument();
    expect(read()).toEqual(['70,000 ₫', '70,000 ₫', '0 ₫']);
  });

  it('reads the day that is pressed: its total, the two parts of it, and its transactions', async () => {
    const { user } = renderChart();
    await screen.findByText('Lunch on 2026-12-10');
    await user.click(column('2026-12-02'));
    expect(read()).toEqual(['2,200,000 ₫', '200,000 ₫', '2,000,000 ₫']);
    expect(column('2026-12-02')).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('Lunch on 2026-12-02')).toBeInTheDocument();
    expect(listed()).toBe('2026-12-02');

    // One at a time. Savings taken back lower the total of their day.
    await user.click(column('2026-12-09'));
    expect(read()).toEqual(['−500,000 ₫', '0 ₫', '−500,000 ₫']);
    expect(column('2026-12-02')).toHaveAttribute('aria-pressed', 'false');
    expect(await screen.findByText('Lunch on 2026-12-09')).toBeInTheDocument();
    expect(screen.queryByText('Lunch on 2026-12-02')).not.toBeInTheDocument();
  });

  it('is one Tab stop, and the arrows read one day after the other', async () => {
    const { user } = renderChart();
    await screen.findByText('Lunch on 2026-12-10');
    const days = within(await findDays('December 2026')).getAllByRole('button');
    expect(days.filter(({ tabIndex }) => tabIndex === 0)).toEqual([column('2026-12-10')]);

    act(() => column('2026-12-10').focus());
    await user.keyboard('{ArrowRight}');
    expect(column('2026-12-11')).toHaveFocus();
    expect(screen.getByTestId('spending-total')).toHaveTextContent('Still to come');
    await user.keyboard('{Home}');
    expect(column('2026-12-01')).toHaveFocus();
    await user.keyboard('{ArrowLeft}{End}');
    expect(column('2026-12-31')).toHaveFocus();
  });

  it('says every column in words, for a screen reader', async () => {
    renderChart();
    await screen.findByText('Lunch on 2026-12-10');
    expect(column('2026-12-02')).toHaveAccessibleName(/2,200,000.*spent 200,000.*savings 2,000,000/);
    expect(column('2026-12-03')).toHaveAccessibleName(/no spending$/);
  });

  it('switches to the last 6 months, where a column says what came in, what went out and what was left', async () => {
    const { user } = renderChart();
    const choice = within(screen.getByRole('group', { name: 'Show by' }));
    expect(choice.getByRole('button', { pressed: true })).toHaveTextContent('By day');
    await user.click(choice.getByRole('button', { name: 'By month' }));

    expect(screen.getByRole('heading', { name: 'The last six months' })).toBeInTheDocument();
    expect(within(months()).getAllByRole('button')).toHaveLength(6);
    expect(read()).toEqual(['2,050,000 ₫', '550,000 ₫', '1,500,000 ₫']);
    expect(screen.queryByTestId('day-list')).not.toBeInTheDocument();

    await user.click(column('2026-07'));
    expect(read()).toEqual(['1,000,000 ₫', '1,000,000 ₫', '0 ₫']);
    expect(screen.getByTestId('month-income')).toHaveTextContent('9,000,000 ₫');
    expect(screen.getByTestId('month-expense')).toHaveTextContent('1,000,000 ₫');
    expect(screen.getByTestId('month-left')).toHaveTextContent('8,000,000 ₫');

    await user.click(choice.getByRole('button', { name: 'By day' }));
    expect(await findDays('December 2026')).toBeInTheDocument();
  });

  it('opens with the chart that was chosen last on this device', async () => {
    const first = renderChart();
    await first.user.click(screen.getByRole('button', { name: 'By month' }));
    first.unmount();

    const second = renderChart();
    expect(months()).toBeInTheDocument();
    await second.user.click(screen.getByRole('button', { name: 'By day' }));
    second.unmount();
    renderChart();
    expect(await findDays('December 2026')).toBeInTheDocument();
  });

  it('follows the Dashboard to another month, and starts again with the day that is read first', async () => {
    const { user, showMonth } = renderChart();
    await screen.findByText('Lunch on 2026-12-10');
    await user.click(column('2026-12-05'));

    showMonth('2026-11');
    expect(await screen.findByText('Lunch on 2026-11-30')).toBeInTheDocument();
    expect(await findDays('November 2026')).toBeInTheDocument();
    expect(getDaily).toHaveBeenLastCalledWith('2026-11');
  });

  it('follows a change on another device in place: the day that is read stays, with its new amounts', async () => {
    const { user } = renderChart();
    await screen.findByText('Lunch on 2026-12-10');
    await user.click(column('2026-12-05'));
    await screen.findByText('Lunch on 2026-12-05');

    let answer;
    getDaily.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await act(async () => void markChanged(['transactions']));
    // Nothing moves while the new numbers are on their way
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(read()[0]).toBe('350,000 ₫');

    await act(async () => answer(makeMonth('2026-12', { 5: { actual: 400000 } })));
    expect(read()[0]).toBe('400,000 ₫');
    expect(listed()).toBe('2026-12-05');
  });

  it('keeps its place while the days are on their way, and asks for no list yet', async () => {
    let answer;
    getDaily.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderChart();
    expect(within(await findDays('December 2026')).getAllByRole('button')).toHaveLength(31);
    expect(getTransactions).not.toHaveBeenCalled();
    await act(async () => answer(answers['2026-12']));
    expect(await screen.findByText('Lunch on 2026-12-10')).toBeInTheDocument();
  });

  it('says when the days cannot be loaded, and "Try again" asks for them once more', async () => {
    getDaily.mockRejectedValueOnce(new Error('Network Error'));
    const { user } = renderChart();
    expect(await screen.findByText('The daily chart could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await findDays('December 2026')).toBeInTheDocument();
    expect(getDaily.mock.calls).toEqual([['2026-12'], ['2026-12']]);
  });
});
