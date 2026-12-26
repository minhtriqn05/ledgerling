import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { chooseOption } from '../test/chooseOption.js';
import GoalsPage from './GoalsPage.tsx';
import { addContribution, getGoals } from '../api/goals.ts';
import { getWallets } from '../api/wallets.ts';
import { markChanged } from '../data/changes.ts';
import { patch } from '../data/patch.ts';

const data = vi.hoisted(() => {
  const goal = (id, name) => ({ _id: id, name, targetAmount: 5000000, savedAmount: 0, progress: 0, remaining: 5000000, completed: false, deadline: null, color: '#4A9FE3' });
  return { TRIP: goal('g1', 'Trip'), BIKE: goal('g2', 'Bike') };
});

vi.mock('../api/goals.ts', () => ({ getGoals: vi.fn(), addContribution: vi.fn() }));
vi.mock('../api/wallets.ts', () => ({ getWallets: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// These tests are about the page, not about what happens inside its cards and dialogs: a card shows the name, the form
// saves Bike at once, and the history and the delete dialog confirm at once too. Only the money dialog is the real one,
// because the page decides what it offers: the savings goals and the accounts with their available money.
vi.mock('./goals/GoalCard.tsx', () => ({
  default: ({ goal, onHistory, onDelete }) => (
    <>
      <h3>{goal.name}</h3>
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

function renderPage() {
  render(
    <MemoryRouter>
      <GoalsPage />
    </MemoryRouter>
  );
}

const click = async (name) => userEvent.click(await screen.findByRole('button', { name }));
// The two numbers of the hero
const totals = () => screen.queryByRole('region', { name: 'Savings' });

// The code of the dialogs comes with the first one that opens. Loading it here keeps that wait out of the tests.
beforeAll(() => import('./goals/GoalDialogs.tsx'), 60000);
beforeEach(() => {
  vi.resetAllMocks();
  getWallets.mockResolvedValue([CASH]);
});

describe('GoalsPage', () => {
  it('keeps a goal saved while a live refresh was on its way', async () => {
    getGoals.mockResolvedValueOnce([data.TRIP]);
    render(
      <MemoryRouter>
        <GoalsPage />
      </MemoryRouter>
    );
    expect(await screen.findByRole('heading', { name: 'Trip' })).toBeInTheDocument();

    // Another device changed something: the list is asked for again, and that answer is slow and has no Bike
    let answerRefresh;
    getGoals.mockReturnValueOnce(new Promise((resolve) => (answerRefresh = resolve)));
    getGoals.mockResolvedValue([data.BIKE, data.TRIP]);
    act(() => void markChanged(['goals']));
    expect(getGoals).toHaveBeenCalledTimes(2);

    await click('New savings goal');
    await click('Save the form');
    expect(await screen.findByRole('heading', { name: 'Bike' })).toBeInTheDocument();

    await act(async () => answerRefresh([data.TRIP]));
    expect(screen.getByRole('heading', { name: 'Bike' })).toBeInTheDocument();
  });

  it('is called Savings, and says how many savings goals there are and how many are completed', async () => {
    getGoals.mockResolvedValue([data.TRIP, { ...data.BIKE, savedAmount: 5000000, completed: true }]);
    renderPage();

    expect(screen.getByRole('heading', { name: 'Savings', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Savings · Ledgerling');
    expect(await screen.findByText('2 savings goals · 1 completed')).toBeInTheDocument();
  });

  it('adds up what is set aside and all the targets', async () => {
    getGoals.mockResolvedValue([
      { ...data.TRIP, savedAmount: 1500000 },
      { ...data.BIKE, savedAmount: 250000, targetAmount: 8000000 },
    ]);
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    expect(totals()).toHaveTextContent(/Saved so far ?1,750,000 ₫ ?All targets together ?13,000,000 ₫/);
  });

  it('invites to start the first savings goal on an empty page', async () => {
    getGoals.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'No savings goals yet' })).toBeInTheDocument();
    expect(totals()).not.toBeInTheDocument();
    // Nothing can receive money yet
    expect(screen.queryByRole('button', { name: 'Set money aside' })).not.toBeInTheDocument();

    // The second button of that name is the one under the text; the first is in the header, as always
    const buttons = screen.getAllByRole('button', { name: 'New savings goal' });
    expect(buttons).toHaveLength(2);
    await userEvent.click(buttons[1]);
    expect(await screen.findByRole('button', { name: 'Save the form' })).toBeInTheDocument();
  });

  it('says that the savings are loading, with nothing to add yet', async () => {
    let answer;
    getGoals.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Loading savings…');
    // The labels are there, the numbers are not
    expect(totals()).toHaveTextContent(/^Saved so far ?All targets together$/);
    expect(screen.getByRole('button', { name: 'Set money aside' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'New savings goal' })).toBeDisabled();

    await act(async () => answer([data.TRIP]));
    expect(screen.queryByText('Loading savings…')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set money aside' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'New savings goal' })).toBeEnabled();
  });

  it('says why the savings could not be loaded instead of an empty page, and "Try again" loads them', async () => {
    getGoals.mockRejectedValueOnce(new Error('Network Error'));
    getGoals.mockResolvedValue([data.TRIP]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.queryByText('No savings goals yet')).not.toBeInTheDocument();

    await click('Try again');
    expect(await screen.findByRole('heading', { name: 'Trip' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('GoalsPage: Set money aside', () => {
  it('does not need a savings goal first: the dialog asks which one gets the money', async () => {
    getGoals.mockResolvedValueOnce([data.TRIP, data.BIKE]);
    getGoals.mockResolvedValue([data.TRIP, { ...data.BIKE, savedAmount: 400000 }]);
    addContribution.mockResolvedValue({ ...data.BIKE, savedAmount: 400000 });
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    await click('Set money aside');
    const dialog = await screen.findByRole('dialog', { name: 'Add money' });
    expect(within(dialog).getByRole('combobox', { name: 'From the wallet' })).toHaveTextContent('Cash · 1,200,000 ₫ available');
    const offered = await chooseOption('Savings goal that gets the money', 'Bike');
    expect(offered).toEqual(['Choose a savings goal', 'Trip', 'Bike']);
    await userEvent.type(screen.getByLabelText('Amount'), '400000');
    await click('Add to savings');

    expect(addContribution).toHaveBeenCalledWith('g2', expect.objectContaining({ amount: 400000, walletId: 'w1' }));
    expect(toast.success).toHaveBeenCalledWith('Money added');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(totals()).toHaveTextContent(/Saved so far ?400,000 ₫/);
  });

  it('does not offer a goal that is still being saved: the API does not know its id yet', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });
    await act(async () => void patch(['goals'], (list) => [...list, { ...data.BIKE, _id: 'new-1', saving: true }]));
    expect(screen.getByRole('heading', { name: 'Bike' })).toBeInTheDocument();

    await click('Set money aside');
    await screen.findByRole('dialog', { name: 'Add money' });
    expect(await chooseOption('Savings goal that gets the money', 'Trip')).toEqual(['Choose a savings goal', 'Trip']);
  });

  it('offers what is left in the account after money was set aside', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    getWallets.mockResolvedValueOnce([CASH]);
    getWallets.mockResolvedValue([{ ...CASH, saved: 700000, available: 800000 }]);
    addContribution.mockImplementation(async () => {
      afterWrite(() => {});
      return { ...data.TRIP, savedAmount: 400000 };
    });
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    await click('Set money aside');
    expect(await screen.findByText('Up to 1,200,000 ₫ can be set aside.')).toBeInTheDocument();
    await chooseOption('Savings goal that gets the money', 'Trip');
    await userEvent.type(screen.getByLabelText('Amount'), '400000');
    await click('Add to savings');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await click('Set money aside');
    expect(await screen.findByText('Up to 800,000 ₫ can be set aside.')).toBeInTheDocument();
  });

  it('says when the accounts could not be loaded, and "Try again" loads them', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    getWallets.mockRejectedValueOnce(new Error('Network Error'));
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    await click('Set money aside');
    expect(await screen.findByText('Wallets could not be loaded.')).toBeInTheDocument();
    // Not that there is no account: the user has one
    expect(screen.queryByText(/There is no account/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to savings' })).toBeDisabled();

    await click('Try again');
    expect(await screen.findByRole('combobox', { name: 'From the wallet' })).toHaveTextContent('Cash · 1,200,000 ₫ available');
    expect(screen.getByRole('button', { name: 'Add to savings' })).toBeEnabled();
  });

  it('says that the accounts are on their way', async () => {
    let answer;
    getGoals.mockResolvedValue([data.TRIP]);
    getWallets.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    await click('Set money aside');
    expect(await screen.findByText('Loading wallets…')).toBeInTheDocument();
    await act(async () => answer([CASH]));
    expect(screen.getByRole('combobox', { name: 'From the wallet' })).toHaveTextContent('Cash');
  });

  it('asks for an account first when every one of them is archived', async () => {
    getGoals.mockResolvedValue([data.TRIP]);
    getWallets.mockResolvedValue([{ ...CASH, archived: true }]);
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    await click('Set money aside');
    expect(await screen.findByText(/^There is no wallet to take money from\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to savings' })).toBeDisabled();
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
      'a savings goal was deleted',
      async () => {
        await click('Delete Trip');
        await click('Confirm the delete');
      },
    ],
    ['something changed on another device', async () => act(() => void markChanged(['wallets', 'transactions']))],
  ])('offers the money that is back in the account after %s', async (_change, change) => {
    getGoals.mockResolvedValue([data.TRIP, data.BIKE]);
    getWallets.mockResolvedValueOnce([CASH]);
    getWallets.mockResolvedValue([{ ...CASH, saved: 0, available: 1500000 }]);
    renderPage();
    await screen.findByRole('heading', { name: 'Trip' });

    await change();
    await click('Set money aside');
    expect(await screen.findByText('Up to 1,500,000 ₫ can be set aside.')).toBeInTheDocument();
  });
});
