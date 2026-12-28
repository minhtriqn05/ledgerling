import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GetStarted from './GetStarted.tsx';
import { queryClient } from '../../data/queryClient.ts';
import { getBudgets } from '../../api/budgets.ts';
import { getCategories } from '../../api/categories.ts';
import { getWallets } from '../../api/wallets.ts';
import { renderInApp } from '../../test/inApp.jsx';

vi.mock('../../api/budgets.ts', () => ({ getBudgets: vi.fn() }));
vi.mock('../../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
// Says which form was opened, and what with
vi.mock('./StepDialogs.tsx', () => ({
  default: ({ dialogs }) => <output>{JSON.stringify(dialogs.list)}</output>,
}));

const CASH = { _id: 'w1', name: 'Cash', isDefault: true, initialBalance: 0, income: 0, debtIn: 0, transfersIn: 0 };
const FOOD = { _id: 'c2', name: 'Food', type: 'expense', icon: 'utensils' };
const CATEGORIES = [{ _id: 'c1', name: 'Bills', type: 'expense', icon: 'receipt' }, FOOD, { _id: 'c3', name: 'Salary', type: 'income', icon: 'briefcase' }];

const renderSteps = (props) => renderInApp(<GetStarted {...props} />);
const MONEY = 'How much do you have now?';
const ENTRY = 'Write the first entry';
const LIMIT = /^Set a limit for/;
const stepFor = (title) => screen.getByRole('heading', { name: title, level: 3 }).closest('li');
const isDone = (title) => stepFor(title).dataset.done === 'true';

beforeEach(() => {
  vi.resetAllMocks();
  getBudgets.mockResolvedValue([]);
  getCategories.mockResolvedValue(CATEGORIES);
  getWallets.mockResolvedValue([CASH]);
});

describe('GetStarted', () => {
  it('has three steps, none done for a new account, with a limit for food first', async () => {
    renderSteps();
    expect(await screen.findByRole('heading', { name: 'Set a limit for Food' })).toBeInTheDocument();
    expect(within(screen.getByTestId('get-started')).getAllByRole('listitem')).toHaveLength(3);
    expect([MONEY, ENTRY, LIMIT].map(isDone)).toEqual([false, false, false]);
  });

  it('opens the form of each step without leaving the Dashboard', async () => {
    const { lent, router } = renderSteps();
    const opened = () => screen.getByRole('status', { hidden: true }).textContent;
    await userEvent.click(screen.getByRole('button', { name: 'Write it now' }));
    expect(lent.openEntry).toHaveBeenCalledOnce();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Enter the balance' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Enter the balance' }));
    await waitFor(() => expect(opened()).toContain('"wallet"'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Set a limit' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Set a limit' }));
    await waitFor(() => expect(opened()).toContain('"budget"'));
    expect(opened()).toContain('"Food"');
    expect(router.state.location.pathname).toBe('/');
  });

  it('waits with a step whose form has nothing to start from yet', () => {
    getWallets.mockReturnValue(new Promise(() => {}));
    getBudgets.mockReturnValue(new Promise(() => {}));
    renderSteps();
    expect(screen.getByRole('button', { name: 'Enter the balance' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Set a limit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Write it now' })).toBeEnabled();
  });

  it('ticks what is done: a budget, a wallet that knows what is in it, a transaction', async () => {
    getBudgets.mockResolvedValue([{ _id: 'b1' }]);
    getWallets.mockResolvedValue([CASH, { ...CASH, _id: 'w2', isDefault: false, initialBalance: 2000000 }]);
    renderSteps({ hasTransactions: true });

    await waitFor(() => expect([MONEY, ENTRY, LIMIT].map(isDone)).toEqual([true, true, true]));
    // Also in words, and there is nothing to press any more
    expect(stepFor(MONEY)).toHaveTextContent('Done');
    expect(within(stepFor(MONEY)).queryByRole('button')).not.toBeInTheDocument();
  });

  it('can be closed after the first transaction, and goes by itself when everything is done', async () => {
    getWallets.mockResolvedValue([{ ...CASH, initialBalance: 1 }]);
    const onClose = vi.fn();
    const { unmount } = renderSteps({ hasTransactions: true, onClose });
    await waitFor(() => expect(isDone(MONEY)).toBe(true));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
    unmount();
    queryClient.clear();

    getBudgets.mockResolvedValue([{ _id: 'b1' }]);
    renderSteps({ hasTransactions: true, onClose });
    await waitFor(() => expect(screen.queryByTestId('get-started')).toBeNull());
  });

  it('leaves a step unticked, without an error, when a request fails', async () => {
    getBudgets.mockRejectedValue(new Error('network'));
    getWallets.mockResolvedValue([{ ...CASH, initialBalance: 1 }]);
    renderSteps();
    await waitFor(() => expect(isDone(MONEY)).toBe(true));
    expect(isDone(LIMIT)).toBe(false);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
