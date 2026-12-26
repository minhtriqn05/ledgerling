import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import SpendingChart from './SpendingChart.jsx';
import { getDaily } from '../../api/stats.js';
import { getTransactions } from '../../api/transactions.js';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/stats.js', () => ({ getDaily: vi.fn() }));
vi.mock('../../api/transactions.js', () => ({ getTransactions: vi.fn() }));
// The chart and the details of a day ask again when another device changed something; here the test decides when
const live = vi.hoisted(() => new Map());
vi.mock('../../hooks/useLiveRefresh.js', () => ({
  useLiveRefresh: (resources, refetch) => {
    live.set([].concat(resources).join(','), refetch);
  },
}));
// Recharts needs a real layout to draw and jsdom has none, so a list stands for the monthly chart. The daily chart is
// made of buttons: that one is real.
vi.mock('./DashboardCharts.jsx', async (importOriginal) => ({
  ...(await importOriginal()),
  MonthlyExpenseChart: ({ data, selected }) => (
    <ul aria-label="Monthly chart">
      {data.map(({ month, label, expense }) => (
        <li key={month}>{`${label} ${expense}${month === selected ? ' (selected)' : ''}`}</li>
      ))}
    </ul>
  ),
}));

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

const chart = (month) => (
  <MemoryRouter>
    <SpendingChart month={month} byMonth={byMonth} />
  </MemoryRouter>
);

function renderChart(month = '2026-12') {
  return { user: userEvent.setup(), ...render(chart(month)) };
}

// Opens the card with the daily chart of December on screen
async function renderDailyChart() {
  const view = renderChart();
  await view.user.click(screen.getByRole('button', { name: 'By day' }));
  await findDays('December 2026');
  return view;
}

const findDays = (month) => screen.findByRole('toolbar', { name: `Spending on each day of ${month}` });
const dayButton = (day) => screen.getByRole('button', { name: new RegExp(`^${day}:`) });

beforeEach(() => {
  // The choice between the two charts is kept there
  localStorage.clear();
  live.clear();
  getDaily.mockReset();
  getDaily.mockImplementation(async (month) => answers[month] ?? makeMonth(month));
  getTransactions.mockReset();
  getTransactions.mockImplementation(async ({ from }) => ({ items: [lunchOn(from)], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } }));
});

describe('SpendingChart', () => {
  it('starts with the monthly chart of the last 6 months, without asking for the days', () => {
    renderChart();

    expect(screen.getByRole('heading', { name: 'Expense by month' })).toBeInTheDocument();
    expect(screen.getByText('Last 6 months')).toBeInTheDocument();
    const months = within(screen.getByRole('list', { name: 'Monthly chart' })).getAllByRole('listitem');
    expect(months).toHaveLength(6);
    expect(months[0]).toHaveTextContent(/^Jul 1000000$/);
    expect(months[4]).toHaveTextContent(/^Nov 5000000$/);
    expect(months[5]).toHaveTextContent(/^Dec 2050000 \(selected\)$/);
    expect(getDaily).not.toHaveBeenCalled();
  });

  it('switches to the days of the month of the Dashboard, and back to the months', async () => {
    const { user } = renderChart();
    const choice = within(screen.getByRole('group', { name: 'Show by' }));
    expect(choice.getByRole('button', { pressed: true })).toHaveTextContent('By month');

    await user.click(choice.getByRole('button', { name: 'By day' }));
    expect(within(await findDays('December 2026')).getAllByRole('button')).toHaveLength(31);
    expect(screen.getByRole('heading', { name: 'Expense by day' })).toBeInTheDocument();
    expect(screen.getByText('Choose a day to see its total and its transactions.')).toBeInTheDocument();
    expect(choice.getByRole('button', { pressed: true })).toHaveTextContent('By day');
    expect(screen.queryByRole('list', { name: 'Monthly chart' })).not.toBeInTheDocument();
    expect(getDaily).toHaveBeenCalledTimes(1);
    expect(getDaily).toHaveBeenCalledWith('2026-12');

    await user.click(choice.getByRole('button', { name: 'By month' }));
    expect(screen.getByRole('heading', { name: 'Expense by month' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Monthly chart' })).toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('opens with the chart that was chosen last on this device', async () => {
    const first = await renderDailyChart();
    first.unmount();

    const second = renderChart();
    expect(await findDays('December 2026')).toBeInTheDocument();
    await second.user.click(screen.getByRole('button', { name: 'By month' }));
    second.unmount();

    renderChart();
    expect(screen.getByRole('list', { name: 'Monthly chart' })).toBeInTheDocument();
  });
});

describe('the daily chart in SpendingChart', () => {
  it('goes to another month with the arrows next to the name of the month', async () => {
    const { user } = await renderDailyChart();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(within(await findDays('November 2026')).getAllByRole('button')).toHaveLength(30);
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(getDaily).toHaveBeenLastCalledWith('2026-11');

    // Also into the next year
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(await findDays('January 2027')).toBeInTheDocument();
    expect(getDaily).toHaveBeenLastCalledWith('2027-01');
  });

  it('follows the Dashboard to another month', async () => {
    const { rerender } = await renderDailyChart();

    rerender(chart('2026-11'));
    expect(await findDays('November 2026')).toBeInTheDocument();
    expect(getDaily).toHaveBeenLastCalledWith('2026-11');
  });

  it('has the totals of the month in its legend: what was spent, and the savings without what was taken back', async () => {
    const { user } = await renderDailyChart();

    expect(screen.getByTestId('daily-spent')).toHaveTextContent(/^550,000 ₫$/);
    expect(screen.getByTestId('daily-spent').closest('li')).toHaveTextContent('Actually spent');
    expect(screen.getByTestId('daily-saved')).toHaveTextContent(/^1,500,000 ₫$/);
    expect(screen.getByTestId('daily-saved').closest('li')).toHaveTextContent('Savings');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await findDays('November 2026');
    expect(screen.getByTestId('daily-spent')).toHaveTextContent(/^70,000 ₫$/);
    expect(screen.getByTestId('daily-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('opens the details of the chosen day under the chart, until they are closed', async () => {
    const { user } = await renderDailyChart();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();

    await user.click(dayButton('2 December 2026'));
    const details = screen.getByRole('region', { name: '2 December 2026' });
    expect(within(details).getByTestId('day-total')).toHaveTextContent(/^2,200,000 ₫$/);
    expect(await within(details).findByText('Lunch on 2026-12-02')).toBeInTheDocument();
    expect(dayButton('2 December 2026')).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(details).getByRole('button', { name: 'Close 2 December 2026' }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(dayButton('2 December 2026')).toHaveAttribute('aria-pressed', 'false');
  });

  it('gives the focus back to the day when its details are closed with the keyboard', async () => {
    const { user } = await renderDailyChart();
    await user.click(dayButton('5 December 2026'));

    screen.getByRole('button', { name: 'Close 5 December 2026' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(dayButton('5 December 2026')).toHaveFocus();

    // So the arrows go on from that day
    await user.keyboard('{ArrowRight}');
    expect(dayButton('6 December 2026')).toHaveFocus();
  });

  it('names its month picker, because the Dashboard has one too', async () => {
    await renderDailyChart();
    const picker = screen.getByRole('group', { name: 'Expense by day' });
    expect(within(picker).getByRole('button', { name: 'Previous month' })).toBeInTheDocument();
  });

  it('shows one day at a time, and a second click on the day closes it', async () => {
    const { user } = await renderDailyChart();

    await user.click(dayButton('2 December 2026'));
    await user.click(dayButton('5 December 2026'));
    const details = screen.getByRole('region');
    expect(details).toHaveAccessibleName('5 December 2026');
    expect(within(details).getByTestId('day-total')).toHaveTextContent(/^350,000 ₫$/);
    expect(await within(details).findByText('Lunch on 2026-12-05')).toBeInTheDocument();
    expect(within(details).queryByText('Lunch on 2026-12-02')).not.toBeInTheDocument();

    await user.click(dayButton('5 December 2026'));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('closes the details of the day when another month is chosen', async () => {
    const { user } = await renderDailyChart();
    await user.click(dayButton('5 December 2026'));
    expect(screen.getByRole('region', { name: '5 December 2026' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await findDays('November 2026');
    expect(screen.queryByRole('region')).not.toBeInTheDocument();

    // They stay closed on the way back
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await findDays('December 2026');
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(dayButton('5 December 2026')).toHaveAttribute('aria-pressed', 'false');
  });

  it('follows a change on another device in place: the chosen day stays open, with its new amounts', async () => {
    const { user } = await renderDailyChart();
    await user.click(dayButton('5 December 2026'));
    await screen.findByText('Lunch on 2026-12-05');

    let answer;
    getDaily.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await act(async () => live.forEach((refetch) => refetch()));
    // Nothing moves while the new numbers are on their way
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByTestId('day-total')).toHaveTextContent(/^350,000 ₫$/);

    await act(async () => answer(makeMonth('2026-12', { 5: { actual: 400000 } })));
    expect(screen.getByTestId('daily-spent')).toHaveTextContent(/^400,000 ₫$/);
    const details = screen.getByRole('region', { name: '5 December 2026' });
    expect(within(details).getByTestId('day-total')).toHaveTextContent(/^400,000 ₫$/);
  });

  it('says that it is loading, without totals, until the API answers', async () => {
    let answer;
    getDaily.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { user } = renderChart();
    await user.click(screen.getByRole('button', { name: 'By day' }));

    expect(screen.getByRole('status')).toHaveTextContent('Loading the daily chart…');
    // A 0 here would say that nothing was spent
    expect(screen.queryByTestId('daily-spent')).not.toBeInTheDocument();
    expect(screen.queryByTestId('daily-saved')).not.toBeInTheDocument();

    answer(answers['2026-12']);
    expect(await findDays('December 2026')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByTestId('daily-spent')).toHaveTextContent(/^550,000 ₫$/);
  });

  it('says when the days cannot be loaded, and "Try again" asks for them once more', async () => {
    getDaily.mockRejectedValueOnce(new Error('Network Error'));
    const { user } = renderChart();
    await user.click(screen.getByRole('button', { name: 'By day' }));

    expect(await screen.findByText('The daily chart could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByTestId('daily-spent')).not.toBeInTheDocument();
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await findDays('December 2026')).toBeInTheDocument();
    expect(screen.queryByText('The daily chart could not be loaded.')).not.toBeInTheDocument();
    expect(getDaily.mock.calls).toEqual([['2026-12'], ['2026-12']]);
  });
});
