import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GoalsPage from './GoalsPage.tsx';
import { getGoals } from '../api/goals.ts';
import { getWallets } from '../api/wallets.ts';
import { markChanged } from '../data/changes.ts';
import { renderInApp } from '../test/inApp.jsx';

const data = vi.hoisted(() => {
  const goal = (id, name) => ({ _id: id, name, targetAmount: 5000000, savedAmount: 0, progress: 0, remaining: 5000000, completed: false, deadline: null, color: '#4A9FE3' });
  return { TRIP: goal('g1', 'Trip'), BIKE: goal('g2', 'Bike') };
});

vi.mock('../api/goals.ts', () => ({ getGoals: vi.fn() }));
vi.mock('../api/wallets.ts', () => ({ getWallets: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// These tests are about the page, not about what happens inside its cards and dialogs: a card shows the name, the form saves Bike at
// once, and the history and the delete dialog confirm at once too.
vi.mock('./goals/GoalCard.tsx', () => ({
  default: ({ goal, onAddMoney, onWithdraw, onHistory, onDelete }) => (
    <>
      <h3>{goal.name}</h3>
      <button onClick={() => onAddMoney(goal)}>Add to {goal.name}</button>
      <button onClick={() => onWithdraw(goal)}>Take out of {goal.name}</button>
      <button onClick={() => onHistory(goal)}>History of {goal.name}</button>
      <button onClick={() => onDelete(goal)}>Delete {goal.name}</button>
    </>
  ),
}));
vi.mock('./goals/GoalFormDialog.tsx', () => ({
  default: ({ onSaved }) => <button onClick={() => afterWrite(() => onSaved(data.BIKE))}>Save the form</button>,
}));
vi.mock('./goals/HistoryDialog.tsx', () => ({
  default: () => <button onClick={() => afterWrite(() => {})}>Delete an entry</button>,
}));
vi.mock('./goals/DeleteGoalDialog.tsx', () => ({
  default: ({ goal, onDeleted }) => <button onClick={() => afterWrite(() => onDeleted(goal))}>Confirm the delete</button>,
}));

// The answer to a write says what changed (api/client.ts), before the dialog hears of it
function afterWrite(done) {
  markChanged(['goals', 'transactions']);
  done();
}

// The account of the user: 300,000 ₫ of its 1,500,000 ₫ is already set aside
const CASH = { _id: 'w1', name: 'Cash', balance: 1500000, saved: 300000, available: 1200000, isDefault: true, archived: false };

const renderPage = () => renderInApp(<GoalsPage />, '/savings');

const click = async (name) => userEvent.click(await screen.findByRole('button', { name }));

// The code of the dialogs comes with the first one that opens. Loading it here keeps that wait out of the tests.
beforeAll(() => import('./goals/GoalDialogs.tsx'), 60000);
beforeEach(() => {
  vi.resetAllMocks();
  getWallets.mockResolvedValue([CASH]);
});

describe('GoalsPage', () => {
  it('keeps a goal saved while a live refresh was on its way', async () => {
    getGoals.mockResolvedValueOnce([data.TRIP]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Trip' })).toBeInTheDocument();

    // Another device changed something: the list is asked for again, and that answer is slow and has no Bike
    let answerRefresh;
    getGoals.mockReturnValueOnce(new Promise((resolve) => (answerRefresh = resolve)));
    getGoals.mockResolvedValue([data.BIKE, data.TRIP]);
    act(() => void markChanged(['goals']));
    expect(getGoals).toHaveBeenCalledTimes(2);

    await click('New goal');
    await click('Save the form');
    expect(await screen.findByRole('heading', { name: 'Bike' })).toBeInTheDocument();

    await act(async () => answerRefresh([data.TRIP]));
    expect(screen.getByRole('heading', { name: 'Bike' })).toBeInTheDocument();
  });

  it('leads with what is set aside in all wallets, next to what can be used and what is there in all', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    getWallets.mockResolvedValue([CASH, { ...CASH, _id: 'w2', name: 'Bank', balance: 500000, saved: 100000, available: 400000, isDefault: false }]);
    renderPage();

    expect(screen.getByRole('heading', { name: 'Savings', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Savings · Ledgerling');
    expect(await screen.findByTestId('savings-saved')).toHaveTextContent('400,000 ₫');
    expect(screen.getByTestId('savings-available')).toHaveTextContent('1,600,000 ₫');
    expect(screen.getByTestId('savings-balance')).toHaveTextContent('2,000,000 ₫');
  });

  it('shows the wallets the savings lie in', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    renderPage();
    const wallets = within(screen.getByRole('region', { name: 'Which wallets the savings are in' }));
    expect(await wallets.findByText('Cash')).toBeInTheDocument();
  });

  it('moves money through the sheet where all money is written down', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    const { lent } = renderPage();
    await click('Add to Trip');
    expect(lent.openEntry).toHaveBeenLastCalledWith({ kind: 'deposit', goal: data.TRIP });
    await click('Take out of Trip');
    expect(lent.openEntry).toHaveBeenLastCalledWith({ kind: 'withdraw', goal: data.TRIP });
  });

  it('invites to start the first goal on an empty page', async () => {
    getGoals.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'No goals yet' })).toBeInTheDocument();
    await click('Create the first goal');
    expect(await screen.findByRole('button', { name: 'Save the form' })).toBeInTheDocument();
  });

  it('says that the savings are loading, with nothing to add yet', async () => {
    let answer;
    getGoals.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderPage();

    expect(screen.getByText('Loading savings…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New goal' })).toBeDisabled();
    // Not "0 ₫" while nobody knows
    expect(screen.queryByTestId('savings-saved')).not.toBeInTheDocument();

    await act(async () => answer([data.TRIP]));
    expect(screen.queryByText('Loading savings…')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New goal' })).toBeEnabled();
  });

  it('says why the savings could not be loaded instead of an empty page, and "Try again" loads them', async () => {
    getGoals.mockRejectedValueOnce(new Error('Network Error'));
    getGoals.mockResolvedValue([data.TRIP]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.queryByText('No goals yet')).not.toBeInTheDocument();

    await click('Try again');
    expect(await screen.findByRole('heading', { name: 'Trip' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says when the wallets could not be loaded, and "Try again" loads them; the goals are there', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    getWallets.mockRejectedValueOnce(new Error('Network Error'));
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Trip' })).toBeInTheDocument();
    await click('Try again');
    expect(await screen.findByTestId('savings-saved')).toHaveTextContent('300,000 ₫');
  });

  it.each([
    [
      'an entry was deleted from a history',
      async () => {
        await click('History of Trip');
        await click('Delete an entry');
      },
    ],
    [
      'a goal was deleted',
      async () => {
        await click('Delete Trip');
        await click('Confirm the delete');
      },
    ],
    ['something changed on another device', async () => act(() => void markChanged(['wallets', 'transactions']))],
  ])('shows the money that can be used again after %s', async (_change, change) => {
    getGoals.mockResolvedValue([data.TRIP, data.BIKE]);
    getWallets.mockResolvedValueOnce([CASH]);
    getWallets.mockResolvedValue([{ ...CASH, saved: 0, available: 1500000 }]);
    renderPage();
    await waitFor(() => expect(screen.getByTestId('savings-available')).toHaveTextContent('1,200,000 ₫'));

    await change();
    await waitFor(() => expect(screen.getByTestId('savings-available')).toHaveTextContent('1,500,000 ₫'));
    expect(screen.getByTestId('savings-saved')).toHaveTextContent('0 ₫');
  });
});
