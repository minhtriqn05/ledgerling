import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MonthBudgets from './MonthBudgets.tsx';
import { getBudgets } from '../../api/budgets.ts';
import { renderInApp } from '../../test/inApp.jsx';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/budgets.ts', () => ({ getBudgets: vi.fn() }));

const makeBudget = (name, overrides = {}) => ({
  _id: name,
  category: { _id: `c-${name}`, name, color: '#F07D62' },
  month: '2026-10',
  amount: 1000000,
  spent: 100000,
  remaining: 900000,
  percent: 10,
  status: 'ok',
  ...overrides,
});
const renderPart = (month = '2026-10') => renderInApp(<MonthBudgets month={month} />);
const findRow = () => screen.findByTestId('budget-row');

beforeEach(() => getBudgets.mockReset());

describe('MonthBudgets', () => {
  it('lists every budget of the month, the fullest first, also the ones that are fine', async () => {
    getBudgets.mockResolvedValue([
      makeBudget('Bills', { spent: 850000, remaining: 150000, percent: 85, status: 'warning' }),
      makeBudget('Coffee'),
      makeBudget('Food', { spent: 1200000, remaining: -200000, percent: 120, status: 'over' }),
      makeBudget('Books'),
    ]);
    renderPart();

    const rows = await screen.findAllByTestId('budget-row');
    // 120%, 85%, then the two at 10% by name
    expect(rows.map((row) => within(row).getByRole('progressbar').getAttribute('aria-label'))).toEqual(['Food', 'Bills', 'Books', 'Coffee']);
    expect(rows.map((row) => row.dataset.status)).toEqual(['over', 'warning', 'ok', 'ok']);
    expect(getBudgets).toHaveBeenCalledWith('2026-10');
  });

  it('shows the amounts, the percent, what is left and the state of a budget that is fine', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food', { amount: 2000000, spent: 200000, remaining: 1800000, percent: 10 })]);
    renderPart();

    const row = await findRow();
    expect(row).toHaveTextContent('200,000 ₫ / 2,000,000 ₫');
    expect(within(row).getByText('10%')).toBeInTheDocument();
    expect(within(row).getByText('1,800,000 ₫ left')).toBeInTheDocument();
    expect(within(row).getByText('Under control')).toBeInTheDocument();
    expect(within(row).getByRole('progressbar', { name: 'Food' })).toHaveAttribute('aria-valuenow', '10');
  });

  it('says how much a budget is over, and its bar stays full', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food', { spent: 1200000, remaining: -200000, percent: 120, status: 'over' })]);
    renderPart();

    const row = await findRow();
    expect(within(row).getByText('Over budget')).toBeInTheDocument();
    expect(within(row).getByText('Over by 200,000 ₫')).toBeInTheDocument();
    expect(within(row).getByText('120%')).toBeInTheDocument();
    expect(within(row).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('is "Close to the limit", not over, for a budget spent exactly to its limit', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food', { spent: 1000000, remaining: 0, percent: 100, status: 'warning' })]);
    renderPart();

    expect(await screen.findByText('Close to the limit')).toBeInTheDocument();
    expect(screen.getByText('0 ₫ left')).toBeInTheDocument();
    expect(screen.queryByText('Over budget')).not.toBeInTheDocument();
  });

  it('shows a budget that is being saved with its limit, and nothing only the API can work out', async () => {
    const { _id, category, month } = makeBudget('Books');
    getBudgets.mockResolvedValue([{ _id, category, month, amount: 500000, saving: true }]);
    renderPart();

    const row = await findRow();
    expect(row).toHaveAttribute('aria-busy', 'true');
    expect(row).toHaveTextContent('/ 500,000 ₫');
    expect(row).not.toHaveTextContent('%');
    expect(within(row).queryByText('Under control')).not.toBeInTheDocument();
  });

  it('invites to create a budget when the month has none, and leads to the Budgets page', async () => {
    let answer;
    getBudgets.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { router } = renderPart('2026-09');
    expect(screen.getByText('Loading budgets…')).toBeInTheDocument();

    answer([]);
    expect(await screen.findByText(/No budgets in September 2026/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create a budget' }));
    expect(router.state.location.pathname).toBe('/budgets');
  });

  it('shows a short message, not a crash, when the budgets cannot be loaded, and "Try again" asks once more', async () => {
    getBudgets.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue([makeBudget('Food')]);
    renderPart();

    expect(await screen.findByText('Budgets could not be loaded.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Under control')).toBeInTheDocument();
  });
});
