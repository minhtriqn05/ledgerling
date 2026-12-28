import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { getCategories } from '../../api/categories.ts';
import { getDebts } from '../../api/debts.ts';
import { addContribution, getGoals } from '../../api/goals.ts';
import { getTags } from '../../api/tags.ts';
import { deleteTemplate, getTemplates } from '../../api/templates.ts';
import { createTransaction, updateTransaction } from '../../api/transactions.ts';
import { getWallets } from '../../api/wallets.ts';
import { patch } from '../../data/patch.ts';
import {
  CATEGORIES, DEBTS, FOOD, LAPTOP, OWN_REPAY, TRIP, WALLETS,
  amountBox, button, chosenIn, namesIn, noteBox, openSheet, refusal, standStill,
} from '../../test/entry.jsx';
import { asNew, KEPT, signIn, signOut } from '../../test/signedIn.js';
import { showSaved } from './savedEffects.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
const letLeavesFall = vi.fn();
vi.mock('./savedEffects.ts', () => ({ showSaved: vi.fn() }));
vi.mock('../../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../../api/debts.ts', () => ({ getDebts: vi.fn(), createDebt: vi.fn() }));
vi.mock('../../api/goals.ts', () => ({ getGoals: vi.fn(), addContribution: vi.fn() }));
vi.mock('../../api/tags.ts', () => ({ getTags: vi.fn() }));
vi.mock('../../api/templates.ts', () => ({ getTemplates: vi.fn(), createTemplate: vi.fn(), deleteTemplate: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ createTransaction: vi.fn(), updateTransaction: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const save = (user) => user.click(button('Save'));
const saveChanges = (user) => user.click(button('Save changes'));
const openDetails = (user) => user.click(screen.getByText('Add details'));
async function retype(user, digits) {
  await user.clear(amountBox());
  await user.type(amountBox(), digits);
}

beforeEach(() => {
  vi.resetAllMocks();
  showSaved.mockReturnValue(letLeavesFall);
  signIn();
  standStill();
  getCategories.mockResolvedValue(CATEGORIES);
  getWallets.mockResolvedValue(WALLETS);
  getDebts.mockResolvedValue(DEBTS);
  getGoals.mockResolvedValue([LAPTOP, TRIP]);
  getTags.mockResolvedValue([]);
  getTemplates.mockResolvedValue([]);
  addContribution.mockResolvedValue(LAPTOP);
  createTransaction.mockResolvedValue({ _id: 'new' });
  updateTransaction.mockImplementation(async (id, body) => ({ ...LUNCH, ...body, _id: id }));
});
afterEach(async () => {
  vi.useRealTimers();
  await signOut();
});

describe('EntrySheet: savings', () => {
  it('sets money aside in a goal, from a wallet that takes new money', async () => {
    const { user, onClose } = await openSheet({ kind: 'deposit', goal: LAPTOP }, 'Vietcombank');
    expect(namesIn('For the goal')).toEqual(['New laptop', 'Trip']);
    expect(namesIn('From the wallet')).toEqual(['Vietcombank', 'Cash']);
    await user.type(amountBox(), '200000');
    await user.click(button('Vietcombank'));
    await user.click(button('Yesterday'));
    await openDetails(user);
    await user.type(noteBox(), ' bonus ');
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(addContribution).toHaveBeenCalledExactlyOnceWith('laptop', { amount: 200000, walletId: 'vcb', note: 'bonus', date: '2026-10-27' });
    expect(showSaved).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tagName: 'BUTTON' }), 'laptop');
    expect(letLeavesFall).not.toHaveBeenCalled();
  });

  it('celebrates the deposit that fills the goal', async () => {
    addContribution.mockResolvedValue({ ...TRIP, savedAmount: 2000000, remaining: 0, completed: true });
    const { user } = await openSheet({ kind: 'deposit', goal: TRIP }, 'Vietcombank');
    await user.type(amountBox(), '2000000');
    await user.click(button('Vietcombank'));
    await save(user);
    await waitFor(() => expect(letLeavesFall).toHaveBeenCalledOnce());
  });

  it('refuses to set aside more than the wallet has available, without asking the API', async () => {
    const { user } = await openSheet({ kind: 'deposit', goal: LAPTOP }, 'Vietcombank');
    await user.type(amountBox(), '1000001');
    expect(screen.getByText('Cash only has 1,000,000 ₫ available.')).toBeInTheDocument();
    await save(user);
    expect(addContribution).not.toHaveBeenCalled();
  });

  it('asks which goal gets the money when it opens without one', async () => {
    const { user } = await openSheet();
    await user.click(button('Savings'));
    await user.type(amountBox(), '1000');
    await user.click(button('Trip'));
    await save(user);
    expect(addContribution).toHaveBeenCalledWith('trip', expect.objectContaining({ amount: 1000, walletId: 'cash' }));
  });

  it('does not offer a goal that is still being saved: the API does not know its id yet', async () => {
    await openSheet({ kind: 'deposit' }, 'New laptop');
    await act(async () => void patch(['goals'], (list) => [...list, { ...TRIP, _id: 'new-1', name: 'Bike', saving: true }]));
    expect(namesIn('For the goal')).toEqual(['New laptop', 'Trip']);
  });

  it('takes money out as an amount below 0, back to a wallet that holds money of the goal, at most what it holds', async () => {
    const { user } = await openSheet({ kind: 'withdraw', goal: LAPTOP }, 'Vietcombank');
    expect(namesIn('Back to the wallet')).toEqual(['Cash', 'Vietcombank']);
    await user.type(amountBox(), '100001');
    await user.click(button('Vietcombank'));
    expect(screen.getByText('This goal has 100,000 ₫ from Vietcombank.')).toBeInTheDocument();
    await save(user);
    expect(addContribution).not.toHaveBeenCalled();
    await user.click(button('Take out all'));
    await save(user);
    expect(addContribution).toHaveBeenCalledExactlyOnceWith('laptop', { amount: -100000, walletId: 'vcb', note: '', date: '2026-10-28' });
  });

  it('has nothing to take out of an empty goal', async () => {
    const { user } = await openSheet({ kind: 'withdraw', goal: TRIP }, 'New laptop');
    expect(screen.queryByRole('group', { name: 'Back to the wallet' })).not.toBeInTheDocument();
    expect(screen.getByText('No money is set aside here yet.')).toBeInTheDocument();
    await user.click(button('New laptop'));
    expect(chosenIn('Back to the wallet')).toEqual(['Cash']);
  });

  it('comes back with everything typed when the API refuses', async () => {
    addContribution.mockRejectedValue(refusal('X', 'Another device was faster'));
    const { user, onClose } = await openSheet({ kind: 'deposit', goal: LAPTOP }, 'Vietcombank');
    await user.type(amountBox(), '200000');
    await save(user);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Another device was faster'));
    expect(onClose).not.toHaveBeenCalled();
    expect(amountBox()).toHaveValue('200,000');
  });

  it('leads to the savings when there is no goal yet', async () => {
    getGoals.mockResolvedValue([]);
    const { user } = await openSheet({ kind: 'deposit' }, 'Vietcombank');
    expect(screen.getByRole('link')).toHaveAttribute('href', '/savings');
    await user.type(amountBox(), '1000');
    await save(user);
    expect(addContribution).not.toHaveBeenCalled();
  });
});

const LUNCH = {
  _id: 't1', type: 'expense', debtKind: null, category: FOOD, wallet: { _id: 'vcb', name: 'Vietcombank' }, amount: 45000, note: 'Lunch',
  tags: ['work'], date: '2026-10-25T18:30:00.000Z', debt: null, version: 1,
};
const PAYMENT = {
  _id: 't2', type: 'debt', debtKind: 'repay', category: CATEGORIES.find(({ _id }) => _id === 'repay'), wallet: { _id: 'cash', name: 'Cash' },
  amount: 2000000, note: '', tags: [], date: '2026-10-20T05:00:00.000Z', debt: { _id: 'nam', kind: 'borrow', person: 'Anh Nam', dueDate: null }, version: 1,
};
const openingOf = (kind) => ({ ...PAYMENT, _id: 't3', debtKind: kind, amount: 5000000, category: CATEGORIES.find(({ _id }) => _id === kind), debt: { ...PAYMENT.debt, kind } });

describe('EntrySheet: editing an expense or an income', () => {
  it('starts from the transaction and sends its fields, without the day nobody touched', async () => {
    const { user, onClose } = await openSheet({ transaction: LUNCH });
    expect(screen.getByRole('dialog', { name: 'Edit this entry' })).toBeInTheDocument();
    expect(amountBox()).toHaveValue('45,000');
    expect(chosenIn('Category')).toEqual(['Food']);
    expect(chosenIn('Wallet')).toEqual(['Vietcombank']);
    expect(chosenIn('Date')).toEqual(['26 Oct']); // the day in Vietnam
    expect(noteBox()).toHaveValue('Lunch');
    expect(button('Remove tag work')).toBeInTheDocument();
    await retype(user, '60000');
    await saveChanges(user);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith(
      't1',
      { categoryId: 'food', amount: 60000, note: 'Lunch', tags: ['work'], walletId: 'vcb', version: expect.anything() },
      KEPT
    );
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('sends the day when it changed', async () => {
    const { user } = await openSheet({ transaction: LUNCH });
    await user.click(button('Yesterday'));
    await saveChanges(user);
    expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ date: '2026-10-27T12:00:00+07:00' }), KEPT);
  });

  it('can become an income, but nothing about savings or a debt', async () => {
    const { user } = await openSheet({ transaction: LUNCH });
    expect(namesIn('Category')).toEqual(['Food', 'Transport', 'Bank']);
    expect(namesIn('Type')).toEqual(['Expense', 'Income']);
    await user.click(button('Income'));
    await user.click(button('Salary'));
    await saveChanges(user);
    expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ categoryId: 'salary' }), KEPT);
  });

  it('keeps the archived wallet it is in', async () => {
    const { user } = await openSheet({ transaction: { ...LUNCH, wallet: { _id: 'old', name: 'Old card' } } });
    expect(namesIn('Wallet')).toEqual(['Vietcombank', 'Cash', 'Old card']);
    expect(chosenIn('Wallet')).toEqual(['Old card']);
    await saveChanges(user);
    expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ walletId: 'old' }), KEPT);
  });

  it('counts its old amount in what is available', async () => {
    getWallets.mockResolvedValue([{ ...WALLETS[0], available: 20000 }]);
    const { user } = await openSheet({ transaction: LUNCH });
    await retype(user, '65000');
    expect(screen.queryByText(/more than what is available/)).not.toBeInTheDocument();
    await retype(user, '65001');
    expect(screen.getByText(/more than what is available/)).toBeInTheDocument();
  });
});

describe('EntrySheet: editing a debt transaction', () => {
  beforeEach(() => getCategories.mockResolvedValue([OWN_REPAY, ...CATEGORIES]));

  it('says which debt it belongs to, keeps its kind, and counts its own old amount in what it can be', async () => {
    const { user } = await openSheet({ transaction: PAYMENT }, /Anh Nam/);
    expect(screen.getByText('A payment of the debt with Anh Nam.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Type' })).not.toBeInTheDocument();
    // 3,000,000 ₫ are left, and the 2,000,000 ₫ of this payment can be used again
    await retype(user, '5000001');
    await saveChanges(user);
    expect(updateTransaction).not.toHaveBeenCalled();
    await retype(user, '5000000');
    await saveChanges(user);
    expect(updateTransaction).toHaveBeenCalledWith('t2', expect.objectContaining({ amount: 5000000 }));
    // The API refuses a debt that did not change
    expect(updateTransaction.mock.calls[0][1]).not.toHaveProperty('debtId');
  });

  it('can move to another debt, for at most what is left of that one', async () => {
    const { user } = await openSheet({ transaction: PAYMENT }, /Chị Hoa/);
    await user.click(button(/Chị Hoa/));
    await saveChanges(user);
    expect(amountBox()).toHaveAccessibleDescription(/^Only 800,000.₫ is left with Chị Hoa/);
    await retype(user, '800000');
    await saveChanges(user);
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith('t2', expect.objectContaining({ amount: 800000, debtId: 'hoa' }));
  });

  it('still offers its own debt when this payment settled it', async () => {
    await openSheet({ transaction: { ...PAYMENT, amount: 1000000, debt: { ...PAYMENT.debt, _id: 'tuan', person: 'Tuấn' } } }, /Tuấn/);
    expect(chosenIn('Pay back to')).toEqual([expect.stringMatching(/Tuấn/)]);
    expect(button('All that is left')).toBeEnabled();
  });

  it.each(['borrow', 'lend'])('changes the amount that opened a debt (%s), with no debt to choose', async (kind) => {
    const { user } = await openSheet({ transaction: openingOf(kind) }, 'Vietcombank');
    expect(screen.getByText('This transaction opened the debt with Anh Nam.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /Pay back to|Who pays you back/ })).not.toBeInTheDocument();
    await retype(user, '6000000');
    await saveChanges(user);
    expect(updateTransaction).toHaveBeenCalledWith('t3', { categoryId: kind, amount: 6000000, note: '', tags: [], walletId: 'cash', version: expect.anything() });
  });

  it('comes back when the API refuses', async () => {
    updateTransaction.mockRejectedValue(refusal('DEBT_BELOW_PAID', 'Refused'));
    const { user, onClose } = await openSheet({ transaction: openingOf('borrow') }, 'Vietcombank');
    await retype(user, '1000000');
    await saveChanges(user);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The amount cannot be less than what was already paid back'));
    expect(onClose).not.toHaveBeenCalled();
    expect(amountBox()).toHaveValue('1,000,000');
  });
});

describe('EntrySheet: templates', () => {
  const MORNING = { _id: 'p1', name: 'Morning coffee', amount: 35000, note: 'coffee', category: FOOD };
  beforeEach(() => getTemplates.mockResolvedValue([MORNING]));
  const openTemplates = async () => {
    const sheet = await openSheet();
    await openDetails(sheet.user);
    return sheet;
  };

  it('one press saves it as a transaction of today, in the wallet that is chosen', async () => {
    const { user, onClose } = await openTemplates();
    await user.click(button('Vietcombank'));
    await user.click(button(/^Morning coffee.*35,000/));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledExactlyOnceWith(
      asNew({ categoryId: 'food', amount: 35000, note: 'coffee', walletId: 'vcb', date: '2026-10-28T12:00:00+07:00' }),
      KEPT
    );
  });

  it('asks before it deletes one, and keeps it when that fails', async () => {
    deleteTemplate.mockRejectedValueOnce(refusal('X', 'Not now')).mockResolvedValueOnce(undefined);
    const { user } = await openTemplates();
    await user.click(button('Delete template Morning coffee'));
    expect(deleteTemplate).not.toHaveBeenCalled();
    await user.click(button('Delete'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Not now'));
    expect(await screen.findByRole('button', { name: /^Morning coffee/, hidden: true })).toBeInTheDocument();
    getTemplates.mockResolvedValue([]);
    await user.click(button('Delete'));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Morning coffee/ })).not.toBeInTheDocument());
    expect(deleteTemplate).toHaveBeenLastCalledWith('p1');
  });
});
