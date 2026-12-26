import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AdminStats from './AdminStats.jsx';

// Recharts needs a real layout to draw; jsdom has none
vi.mock('./AdminCharts.jsx', () => ({ default: ({ data, name }) => <p>{data ? `${name}: ${data.length} days` : `${name}: waiting`}</p> }));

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

const totals = () => screen.getByRole('region');

describe('AdminStats', () => {
  it('shows the three totals and the days of both charts', () => {
    render(<AdminStats stats={STATS} />);
    expect(totals()).toHaveTextContent(/1,204.*87.*53,210/);
    expect(screen.getByText('New users: 1 days')).toBeInTheDocument();
    expect(screen.getByText('Transactions: 2 days')).toBeInTheDocument();
  });

  it('has the same cards while the numbers are on their way', () => {
    render(<AdminStats />);
    expect(totals()).toHaveTextContent(/^UsersActive in the last 7 daysTransactions$/);
    expect(screen.getByText('New users: waiting')).toBeInTheDocument();
    expect(screen.getByText('Transactions: waiting')).toBeInTheDocument();
  });
});
