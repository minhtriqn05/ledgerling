import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import BudgetAlerts from './BudgetAlerts.jsx';
import { getBudgets } from '../../api/budgets.js';
import { markChanged } from '../../data/changes.js';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/budgets.js', () => ({ getBudgets: vi.fn() }));

// formatVnd puts a non-breaking space (U+00A0) before ₫
const NBSP = ' ';

function makeBudget(name, overrides = {}) {
  return {
    _id: name,
    category: { _id: `c-${name}`, name, color: '#F07D62' },
    month: '2026-10',
    amount: 1000000,
    spent: 100000,
    remaining: 900000,
    percent: 10,
    status: 'ok',
    ...overrides,
  };
}

function renderCard(month = '2026-10', props = {}) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<BudgetAlerts month={month} {...props} />} />
        <Route path="/budgets" element={<p>Budgets page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  getBudgets.mockReset();
});

describe('BudgetAlerts', () => {
  it('asks the API for the month on screen', async () => {
    getBudgets.mockResolvedValue([]);
    renderCard('2026-09');

    await screen.findByText(/No budgets in September 2026/);
    expect(getBudgets).toHaveBeenCalledWith('2026-09');
  });

  it('lists every budget of the month, the fullest first, also the ones that are fine', async () => {
    getBudgets.mockResolvedValue([
      makeBudget('Bills', { spent: 850000, remaining: 150000, percent: 85, status: 'warning' }),
      makeBudget('Coffee', { status: 'ok' }),
      makeBudget('Food', { spent: 1200000, remaining: -200000, percent: 120, status: 'over' }),
      makeBudget('Books', { status: 'ok' }),
    ]);
    renderCard();

    const items = await screen.findAllByRole('listitem');
    // 120%, 85%, then the two at 10% by name
    expect(items.map((item) => within(item).getByRole('progressbar').getAttribute('aria-label'))).toEqual([
      'Food',
      'Bills',
      'Books',
      'Coffee',
    ]);
    expect(items.map((item) => item.getAttribute('data-status'))).toEqual(['over', 'warning', 'ok', 'ok']);
  });

  it('shows the amounts, the percent, what is left and the state of a budget that is fine', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food', { amount: 2000000, spent: 200000, remaining: 1800000, percent: 10 })]);
    renderCard();

    const item = await screen.findByRole('listitem');
    expect(item).toHaveTextContent(`200,000${NBSP}₫ / 2,000,000${NBSP}₫ (10%)`);
    expect(within(item).getByText(`1,800,000${NBSP}₫ left`)).toBeInTheDocument();
    expect(within(item).getByText('Under control')).toBeInTheDocument();
    expect(within(item).getByRole('progressbar', { name: 'Food' })).toHaveAttribute('aria-valuenow', '10');
  });

  it('says how much a budget is over, and its bar stays full', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food', { spent: 1200000, remaining: -200000, percent: 120, status: 'over' })]);
    renderCard();

    const item = await screen.findByRole('listitem');
    expect(within(item).getByText('Over budget')).toBeInTheDocument();
    expect(within(item).getByText(`Over by 200,000${NBSP}₫`)).toBeInTheDocument();
    expect(item).toHaveTextContent('(120%)');
    const bar = within(item).getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(bar.firstChild).toHaveStyle({ width: '100%' });
  });

  it('is "Close to the limit", not over, for a budget spent exactly to its limit', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food', { spent: 1000000, remaining: 0, percent: 100, status: 'warning' })]);
    renderCard();

    expect(await screen.findByText('Close to the limit')).toBeInTheDocument();
    expect(screen.getByText(`0${NBSP}₫ left`)).toBeInTheDocument();
    expect(screen.queryByText('Over budget')).not.toBeInTheDocument();
  });

  it('shows a budget that is being saved with its limit, and nothing only the API can work out', async () => {
    const { _id, category, month } = makeBudget('Books');
    getBudgets.mockResolvedValue([makeBudget('Food'), { _id, category, month, amount: 500000, saving: true }]);
    renderCard();

    const item = (await screen.findByText('Books')).closest('li');
    expect(item).toHaveAttribute('aria-busy', 'true');
    expect(item).toHaveTextContent(`/ 500,000${NBSP}₫`);
    expect(item).not.toHaveTextContent('%');
    expect(within(item).getByRole('progressbar', { name: 'Books' })).toHaveAttribute('aria-valuenow', '0');
    expect(within(item).queryByText('Under control')).not.toBeInTheDocument();
  });

  it('invites the user to create a budget when the month has none', async () => {
    getBudgets.mockResolvedValue([]);
    renderCard();

    expect(await screen.findByText(/No budgets in October 2026 yet/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create a budget' }));
    expect(screen.getByText('Budgets page')).toBeInTheDocument();
  });

  it('with onlyWithBudgets, is there only once a budget is', async () => {
    getBudgets.mockResolvedValue([]);
    const { container } = renderCard('2026-10', { onlyWithBudgets: true });
    await waitFor(() => expect(getBudgets).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();

    getBudgets.mockResolvedValue([makeBudget('Food')]);
    act(() => void markChanged(['budgets']));
    expect(await screen.findByText('Under control')).toBeInTheDocument();
  });

  it('has a "Manage budgets" button that opens the Budgets page', async () => {
    getBudgets.mockResolvedValue([makeBudget('Food')]);
    renderCard();

    await screen.findByText('Under control');
    await userEvent.click(screen.getByRole('button', { name: 'Manage budgets' }));
    expect(screen.getByText('Budgets page')).toBeInTheDocument();
  });

  it('shows a short message, not a crash, when the budgets cannot be loaded', async () => {
    getBudgets.mockRejectedValue(new Error('Network Error'));
    renderCard();

    expect(await screen.findByText('Budgets could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Manage budgets' })).toBeInTheDocument();
  });

  it('shows a loading line until the API answers', async () => {
    let answer;
    getBudgets.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderCard();

    expect(screen.getByText('Loading budgets…')).toBeInTheDocument();
    answer([]);
    expect(await screen.findByText(/No budgets in October 2026 yet/)).toBeInTheDocument();
  });
});
