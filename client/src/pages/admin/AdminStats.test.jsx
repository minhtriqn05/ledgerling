import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AdminStats from './AdminStats.tsx';

const STATS = {
  totalUsers: 1204,
  activeUsers7d: 87,
  totalTransactions: 53210,
  newUsersPerDay: [{ date: '2026-10-01', count: 2 }],
  transactionsPerDay: [
    { date: '2026-10-01', count: 2 },
    { date: '2026-10-02', count: 5 },
  ],
};

const answer = (data) => ({ data, error: '', reload: vi.fn() });
const totals = () => screen.getByRole('group', { name: 'Site totals' });

describe('AdminStats', () => {
  it('shows the three totals and the days of both charts', () => {
    render(<AdminStats stats={answer(STATS)} />);
    expect(totals()).toHaveTextContent(/1,204.*87.*53,210/);
    const [users, transactions] = screen.getAllByRole('slider');
    expect(users).toHaveAttribute('aria-valuetext', '1 Oct 2026: New users 2');
    // Both start at the newest day
    expect(transactions).toHaveAttribute('aria-valuetext', '2 Oct 2026: Transactions 5');
    expect(transactions).toHaveAttribute('aria-valuemax', '2');
  });

  it('has the same cards while the numbers are on their way', () => {
    render(<AdminStats stats={answer(null)} />);
    expect(totals()).toHaveTextContent(/^UsersWrote entries in the last 7 daysTransactions$/);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });
});
