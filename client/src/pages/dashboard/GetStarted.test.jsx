import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import GetStarted from './GetStarted.tsx';
import { queryClient } from '../../data/queryClient.ts';
import { getBudgets } from '../../api/budgets.ts';
import { getGoals } from '../../api/goals.ts';
import { getWallets } from '../../api/wallets.ts';

vi.mock('../../api/budgets.ts', () => ({ getBudgets: vi.fn() }));
vi.mock('../../api/goals.ts', () => ({ getGoals: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));

const CASH = { _id: 'w1', name: 'Cash', initialBalance: 0, income: 0, debtIn: 0, transfersIn: 0 };

function renderCard(props) {
  return render(
    <MemoryRouter>
      <GetStarted {...props} />
    </MemoryRouter>
  );
}

const stepFor = (title) => screen.getByRole('link', { name: title }).closest('li');

beforeEach(() => {
  getBudgets.mockReset();
  getGoals.mockReset();
  getWallets.mockReset().mockResolvedValue([CASH]);
});

describe('GetStarted', () => {
  it('shows the four steps as links to their pages, none done for a new account', async () => {
    getBudgets.mockResolvedValue([]);
    getGoals.mockResolvedValue([]);
    renderCard();

    expect(screen.getByRole('link', { name: 'Add your first transaction' })).toHaveAttribute('href', '/transactions');
    expect(screen.getByRole('link', { name: 'How much money do you have now?' })).toHaveAttribute('href', '/wallets');
    expect(screen.getByRole('link', { name: 'Set a budget' })).toHaveAttribute('href', '/budgets');
    expect(screen.getByRole('link', { name: 'Create a savings goal' })).toHaveAttribute('href', '/savings');
    await waitFor(() => expect(getGoals).toHaveBeenCalled());
    expect(screen.getByText('0 of 4 done')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-done="true"]')).toHaveLength(0);
  });

  it('ticks the budget and goal steps when they exist', async () => {
    getBudgets.mockResolvedValue([{ _id: 'b1' }]);
    getGoals.mockResolvedValue([{ _id: 'g1' }]);
    renderCard();

    await waitFor(() => expect(screen.getByText('2 of 4 done')).toBeInTheDocument());
    expect(stepFor('Set a budget')).toHaveAttribute('data-done', 'true');
    expect(stepFor('Create a savings goal')).toHaveAttribute('data-done', 'true');
    expect(stepFor('Add your first transaction')).toHaveAttribute('data-done', 'false');
    // The tick is also written in words for screen readers
    expect(stepFor('Set a budget')).toHaveTextContent('Done');
    expect(stepFor('Add your first transaction')).toHaveTextContent('To do');
  });

  it('ticks the step of the wallet once some wallet knows what is in it', async () => {
    getBudgets.mockResolvedValue([]);
    getGoals.mockResolvedValue([]);
    getWallets.mockResolvedValue([CASH, { ...CASH, _id: 'w2', initialBalance: 2000000 }]);
    renderCard();

    await waitFor(() => expect(stepFor('How much money do you have now?')).toHaveAttribute('data-done', 'true'));
  });

  it('opens Quick add for the first transaction, without leaving the Dashboard', async () => {
    getBudgets.mockResolvedValue([]);
    getGoals.mockResolvedValue([]);
    const openQuickAdd = vi.fn();
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<Outlet context={{ openQuickAdd }} />}>
            <Route index element={<GetStarted />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('link', { name: 'Add your first transaction' }));
    expect(openQuickAdd).toHaveBeenCalledOnce();
    expect(screen.getByTestId('get-started')).toBeInTheDocument();
  });

  it('can be closed after the first transaction, and goes by itself when everything is done', async () => {
    getBudgets.mockResolvedValue([]);
    getGoals.mockResolvedValue([{ _id: 'g1' }]);
    getWallets.mockResolvedValue([{ ...CASH, initialBalance: 1 }]);
    const onClose = vi.fn();
    const { unmount } = renderCard({ hasTransactions: true, onClose });
    await waitFor(() => expect(screen.getByText('3 of 4 done')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
    unmount();
    queryClient.clear();

    getBudgets.mockResolvedValue([{ _id: 'b1' }]);
    renderCard({ hasTransactions: true, onClose });
    await waitFor(() => expect(screen.queryByTestId('get-started')).toBeNull());
  });

  it('ticks the first step when the Dashboard says there are transactions', async () => {
    getBudgets.mockResolvedValue([]);
    getGoals.mockResolvedValue([]);
    renderCard({ hasTransactions: true });

    expect(screen.getByText('1 of 4 done')).toBeInTheDocument();
    expect(stepFor('Add your first transaction')).toHaveAttribute('data-done', 'true');
    await waitFor(() => expect(getBudgets).toHaveBeenCalled());
  });

  it('leaves a step unticked, without an error, when a request fails', async () => {
    getBudgets.mockRejectedValue(new Error('network'));
    getGoals.mockResolvedValue([{ _id: 'g1' }]);
    renderCard();

    await waitFor(() => expect(screen.getByText('1 of 4 done')).toBeInTheDocument());
    expect(stepFor('Set a budget')).toHaveAttribute('data-done', 'false');
    expect(stepFor('Create a savings goal')).toHaveAttribute('data-done', 'true');
  });
});
