import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DailyExpenseChart from './DailyExpenseChart.tsx';

const NBSP = String.fromCharCode(0xa0);
const day = (number, total, saving = 0) => ({ date: `2026-12-${String(number).padStart(2, '0')}`, total, saving });
const december = Array.from({ length: 31 }, (_, index) => day(index + 1, index === 1 ? 200000 : 0));

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-24T05:00:00.000Z'), toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

describe('DailyExpenseChart', () => {
  it('keeps its place while the report loads', () => {
    render(<DailyExpenseChart month="2026-12" />);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });

  it('starts at today, compares with the month before, and says nothing about the days to come', () => {
    render(<DailyExpenseChart month="2026-12" dailyExpense={december} previousDailyExpense={Array(30).fill(50000)} />);
    const chart = screen.getByRole('slider', { name: 'Expense of each day of December 2026' });
    expect(chart).toHaveAttribute('aria-valuetext', `24 December 2026: Dec 0${NBSP}₫, Nov 50,000${NBSP}₫`);

    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(chart).toHaveAttribute('aria-valuetext', `25 December 2026: Nov 50,000${NBSP}₫`);
    // November has no 31st
    fireEvent.keyDown(chart, { key: 'End' });
    expect(chart).toHaveAttribute('aria-valuetext', '31 December 2026: ');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(2);
  });

  it('leaves the month before out when nothing was spent then, or when the API does not send it yet', () => {
    const { rerender } = render(<DailyExpenseChart month="2026-12" dailyExpense={december} previousDailyExpense={Array(30).fill(0)} />);
    expect(screen.getByRole('slider').getAttribute('aria-valuetext')).not.toContain('Nov');
    rerender(<DailyExpenseChart month="2026-12" dailyExpense={december} />);
    expect(screen.getByRole('slider').getAttribute('aria-valuetext')).not.toContain('Nov');
  });

  it('has the same numbers in a table, made when somebody opens it', async () => {
    const user = userEvent.setup();
    const { container } = render(<DailyExpenseChart month="2026-12" dailyExpense={december} previousDailyExpense={Array(30).fill(50000)} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await user.click(screen.getByText('Show the numbers'));
    // jsdom opens the element but does not say so
    fireEvent(container.querySelector('details'), new Event('toggle'));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(32);
    expect(rows[2]).toHaveTextContent('2 December 2026200,000 ₫50,000 ₫');
    expect(rows[31]).toHaveTextContent('31 December 2026––');
  });
});
