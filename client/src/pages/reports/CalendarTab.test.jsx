import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import CalendarTab from './CalendarTab.jsx';
import { getMonthlyReport } from '../../api/reports.js';

vi.mock('../../api/reports.js', () => ({ getMonthlyReport: vi.fn() }));

// October 2026: 31 days, 10 Oct has 1,000,000 ₫, 3 Oct has 120,000 ₫
function makeReport() {
  const dailyExpense = Array.from({ length: 31 }, (_, i) => {
    const date = `2026-10-${String(i + 1).padStart(2, '0')}`;
    return { date, total: { '2026-10-10': 1000000, '2026-10-03': 120000 }[date] ?? 0 };
  });
  return { month: '2026-10', totals: { income: 0, expense: 1120000, balance: -1120000 }, dailyExpense };
}

// Shows where the app navigated to, so a test can check the filtered Transactions address
function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function renderTab(props = {}) {
  return render(
    <MemoryRouter initialEntries={['/reports']}>
      <Routes>
        <Route path="/reports" element={<CalendarTab month="2026-10" {...props} />} />
        <Route path="/transactions" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  getMonthlyReport.mockReset();
});

describe('CalendarTab', () => {
  it('has the days of the month while the report loads, and does not say yet what was spent on them', () => {
    getMonthlyReport.mockReturnValue(new Promise(() => {}));
    renderTab();

    const days = within(screen.getByRole('group', { name: 'Calendar of October 2026' })).getAllByRole('button');
    expect(days).toHaveLength(31);
    expect(days[9]).toHaveTextContent(/^10$/);
    expect(days[9]).not.toHaveAccessibleDescription();
    expect(screen.queryByText(/₫/)).not.toBeInTheDocument();
  });

  it('shows a button for every day of the month: its name is what it shows, its description the spending', async () => {
    getMonthlyReport.mockResolvedValue(makeReport());
    renderTab();

    expect(await screen.findByRole('button', { description: '10 October 2026: spent 1,000,000 ₫' })).toBeInTheDocument();
    expect(screen.getByRole('button', { description: '1 October 2026: no spending' })).toBeInTheDocument();
    // The name is what the button shows (the day and the short amount), so voice control can use it
    expect(screen.getByRole('button', { description: /^10 October 2026/ })).toHaveTextContent('101M');
    // The chevron of the card is a button too: only the ones in the grid are days
    expect(within(screen.getByRole('group', { name: 'Calendar of October 2026' })).getAllByRole('button')).toHaveLength(31);
    expect(getMonthlyReport).toHaveBeenCalledWith('2026-10');
  });

  it('starts the week on Monday', async () => {
    getMonthlyReport.mockResolvedValue(makeReport());
    renderTab();
    await screen.findByRole('button', { description: /10 October 2026/ });

    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => screen.getByText(d));
    // The order in the page is the order of the columns
    names.slice(1).forEach((name, i) => {
      expect(names[i].compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('starts the week on Sunday when the preference says so', async () => {
    getMonthlyReport.mockResolvedValue(makeReport());
    renderTab({ weekStartsOn: 'sunday' });
    await screen.findByRole('button', { description: /10 October 2026/ });

    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => screen.getByText(d));
    names.slice(1).forEach((name, i) => {
      expect(names[i].compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    // 1 October 2026 is a Thursday: 4 empty cells come before it, so it is in the 5th column
    const cells = [...document.querySelectorAll('[role="group"] > *')].slice(7);
    expect(cells[4]).toHaveAccessibleDescription('1 October 2026: no spending');
  });

  it('shades a day more the more was spent on it', async () => {
    getMonthlyReport.mockResolvedValue(makeReport());
    renderTab();

    const busiest = await screen.findByRole('button', { description: /^10 October 2026/ });
    const light = screen.getByRole('button', { description: /^3 October 2026/ });
    const none = screen.getByRole('button', { description: /^1 October 2026/ });

    expect(busiest.className).toMatch(/level4/);
    expect(light.className).toMatch(/level2/); // the lower half of two days with spending
    expect(none.className).toMatch(/level0/);
  });

  it('marks today, and says nothing about the days after it: they are not days without spending', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-05T05:00:00.000Z') });
    getMonthlyReport.mockResolvedValue(makeReport());
    renderTab();

    expect(await screen.findByRole('button', { current: 'date' })).toHaveAccessibleDescription('5 October 2026: no spending');
    const [ahead] = screen.getAllByRole('button', { name: '6' });
    expect(ahead).not.toHaveAccessibleDescription();
    expect(ahead.className).toMatch(/ahead/);
    // A transaction dated ahead counts
    expect(screen.getByRole('button', { description: /^10 October 2026: spent 1,000,000/ }).className).toMatch(/level4/);
    vi.useRealTimers();
  });

  it('opens the Transactions page filtered to exactly the clicked day', async () => {
    getMonthlyReport.mockResolvedValue(makeReport());
    renderTab();

    await userEvent.click(await screen.findByRole('button', { description: /10 October 2026/ }));

    expect(screen.getByTestId('where')).toHaveTextContent('/transactions?from=2026-10-10&to=2026-10-10');
  });

  it('shows an error with a retry button', async () => {
    getMonthlyReport.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(makeReport());
    renderTab();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { description: /10 October 2026/ })).toBeInTheDocument();
  });
});
