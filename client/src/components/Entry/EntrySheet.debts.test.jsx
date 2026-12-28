import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { getCategories } from '../../api/categories.ts';
import { createDebt, getDebts } from '../../api/debts.ts';
import { getGoals } from '../../api/goals.ts';
import { getTags } from '../../api/tags.ts';
import { getTemplates } from '../../api/templates.ts';
import { createTransaction } from '../../api/transactions.ts';
import { getWallets } from '../../api/wallets.ts';
import { chooseOption } from '../../test/chooseOption.js';
import {
  CASH, CATEGORIES, DEBTS, HOA, LAN, LAPTOP, NAM, OWN_BORROW, OWN_REPAY, TRIP, WALLETS,
  amountBox, button, chosenIn, group, namesIn, noteBox, openSheet, refusal, renderSheet, standStill,
} from '../../test/entry.jsx';
import { pickDate } from '../../test/pickDate.js';
import { signIn, signOut } from '../../test/signedIn.js';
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
const openDetails = (user) => user.click(screen.getByText('Add details'));
const openPayment = (debt = NAM) => openSheet({ kind: debt.kind === 'borrow' ? 'repay' : 'collect', debt }, new RegExp(debt.person));
const sent = () => createTransaction.mock.calls.map(([body]) => body);
const today = '2026-10-28T12:00:00+07:00';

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
  createTransaction.mockResolvedValue({ _id: 'new' });
  createDebt.mockResolvedValue({ _id: 'debt' });
});
afterEach(async () => {
  vi.useRealTimers();
  await signOut();
});

describe('EntrySheet: paying a debt', () => {
  it('pays back what was borrowed: with the debt, its category and its wallet, today', async () => {
    const { user, onClose } = await openPayment(HOA);
    expect(screen.getByRole('dialog', { name: 'Pay back' })).toBeInTheDocument();
    expect(chosenIn('Pay back to')).toEqual([expect.stringMatching(/Chị Hoa.*800,000/)]);
    expect(chosenIn('Wallet')).toEqual(['Vietcombank']);
    await user.type(amountBox(), '300000');
    await user.type(noteBox(), 'first part');
    await save(user);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent()).toEqual([{ categoryId: 'repay', amount: 300000, note: 'first part', tags: [], walletId: 'vcb', debtId: 'hoa', date: today }]);
    expect(toast.success).toHaveBeenCalledOnce();
  });

  it('collects what was lent, into the wallet and on the day that are chosen', async () => {
    const { user } = await openPayment(LAN);
    expect(screen.getByRole('dialog', { name: 'Collect' })).toBeInTheDocument();
    await user.type(amountBox(), '500000');
    await user.click(button('Vietcombank'));
    await user.click(button('Yesterday'));
    await save(user);
    expect(sent()).toEqual([expect.objectContaining({ categoryId: 'collect', debtId: 'lan', walletId: 'vcb', date: '2026-10-27T12:00:00+07:00' })]);
  });

  it('is one press away from an expense or an income, and offers only the open debts of its side', async () => {
    const { user } = await openSheet();
    await user.type(amountBox(), '300000');
    await user.click(button('Pay back'));
    expect(amountBox()).toHaveValue('300,000');
    expect(namesIn('Pay back to')).toEqual([expect.stringMatching(/Anh Nam/), expect.stringMatching(/Chị Hoa/)]);
    await user.click(button('Collect'));
    expect(namesIn('Who pays you back')).toEqual([expect.stringMatching(/Lan/)]);
  });

  it('another debt brings its own wallet', async () => {
    const { user } = await openPayment(NAM);
    expect(chosenIn('Wallet')).toEqual(['Cash']);
    await user.click(button(/Chị Hoa/));
    expect(chosenIn('Wallet')).toEqual(['Vietcombank']);
  });

  it('uses the default wallet when the one of the debt was archived', async () => {
    getDebts.mockResolvedValue([{ ...HOA, wallet: { _id: 'old', name: 'Old card' } }]);
    await openPayment(HOA);
    expect(chosenIn('Wallet')).toEqual(['Cash']);
  });

  it('fills in everything that is left, which settles the debt', async () => {
    const { user } = await openPayment(NAM);
    await user.click(button('All that is left'));
    expect(amountBox()).toHaveValue('3,000,000');
    expect(screen.getByText('That settles it with Anh Nam.')).toBeInTheDocument();
    await save(user);
    expect(sent()).toEqual([expect.objectContaining({ amount: 3000000 })]);
    await waitFor(() => expect(toast.success).toHaveBeenCalledExactlyOnceWith('All settled with Anh Nam'));
    expect(letLeavesFall).toHaveBeenCalledOnce();
  });

  it('does not celebrate a payment of a part, nor one the API refuses', async () => {
    const { user } = await openPayment(NAM);
    await user.type(amountBox(), '1000');
    await save(user);
    await waitFor(() => expect(toast.success).toHaveBeenCalledExactlyOnceWith('Payment saved'));
    createTransaction.mockRejectedValue(new Error('Not now'));
    await openPayment(HOA).then(async (second) => {
      await second.user.click(button('All that is left'));
      await save(second.user);
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(letLeavesFall).not.toHaveBeenCalled();
  });

  it('refuses more than what is left while it is typed, without asking the API', async () => {
    const { user } = await openPayment(NAM);
    await user.type(amountBox(), '3000001');
    expect(screen.getByText('Only 3,000,000 ₫ is left with Anh Nam. Write interest separately.')).toBeInTheDocument();
    await save(user);
    expect(amountBox()).toHaveAccessibleDescription(/^Only 3,000,000.₫ is left/);
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('offers no day before the day of the debt and none after today', async () => {
    const { user } = await openPayment(NAM);
    await user.click(group('Date').getByRole('button', { name: /^Other/ }));
    const calendar = await screen.findByRole('dialog', { name: 'Choose a date' });
    const day = (name) => calendar.querySelector(`[data-month="2026-10"] [data-day="${name}"]`);
    expect(day('2026-10-01')).toBeEnabled();
    expect(day('2026-10-28')).toBeEnabled();
    expect(day('2026-10-29')).toBeDisabled();
    expect(calendar.querySelector('[data-day="2026-09-30"]')?.disabled ?? true).toBe(true);
  });

  it('refuses a day before the debt, for a debt of today', async () => {
    getDebts.mockResolvedValue([{ ...NAM, date: '2026-10-28T05:00:00.000Z' }]);
    const { user } = await openPayment(NAM);
    await user.type(amountBox(), '1000');
    await user.click(button('Yesterday'));
    await save(user);
    expect(screen.getByText('A payment cannot be before the day of the debt (28 Oct 2026).')).toBeInTheDocument();
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('offers a category of its own only when somebody made one, after the usual one', async () => {
    getCategories.mockResolvedValue([OWN_REPAY, ...CATEGORIES]);
    const { user } = await openPayment(NAM);
    await user.type(amountBox(), '1000');
    await openDetails(user);
    expect(await chooseOption('Category', 'Bank loan', user)).toEqual(['Repay debt', 'Bank loan']);
    await save(user);
    expect(sent()).toEqual([expect.objectContaining({ categoryId: 'loan' })]);
  });

  it('says that there is nothing to pay, that the debts are on their way, or that they could not be loaded', async () => {
    let answer;
    getDebts.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { user } = await openSheet({ kind: 'repay' }, 'Vietcombank');
    expect(screen.getByText('Loading your debts…')).toBeInTheDocument();
    await act(async () => answer([LAN]));
    expect(group('Pay back to').queryAllByRole('button')).toEqual([]);
    await user.type(amountBox(), '1000');
    await save(user);
    expect(screen.getByRole('group', { name: 'Pay back to' })).toHaveAccessibleDescription(/./);
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('loads the debts again when that failed', async () => {
    getDebts.mockRejectedValueOnce(new Error('Network Error'));
    const { user } = renderSheet({ kind: 'repay' });
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /Anh Nam/ })).toBeInTheDocument();
  });

  it('comes back with everything typed when the API refuses, and the interest is not sent', async () => {
    createTransaction.mockRejectedValue(refusal('PAYMENT_TOO_MUCH', 'Refused'));
    const { user, onClose } = await openPayment(NAM);
    await user.type(amountBox(), '3000000');
    await openDetails(user);
    await user.type(screen.getByLabelText('Interest paid (optional)'), '50000');
    await save(user);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The amount is more than what is left of this debt'));
    expect(createTransaction).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    expect(amountBox()).toHaveValue('3,000,000');
  });
});

describe('EntrySheet: interest', () => {
  it.each([
    { debt: NAM, label: 'Interest paid (optional)', payment: 'repay', categoryId: 'bank', note: /Anh Nam/ },
    { debt: LAN, label: 'Interest received (optional)', payment: 'collect', categoryId: 'interest', note: /Lan/ },
  ])('of a $payment is an entry of its own, on top of the debt', async ({ debt, label, payment, categoryId, note }) => {
    const { user, onClose } = await openPayment(debt);
    await user.type(amountBox(), '1000000');
    await openDetails(user);
    await user.type(screen.getByLabelText(label), '50000');
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [first, second] = sent();
    expect(first).toMatchObject({ categoryId: payment, amount: 1000000, debtId: debt._id });
    expect(second).toEqual({ categoryId, amount: 50000, walletId: 'cash', date: today, note: expect.stringMatching(note) });
  });

  it('can be put in another category of its side, never in one of the other side', async () => {
    const { user } = await openPayment(NAM);
    await user.type(amountBox(), '1000');
    await openDetails(user);
    await user.type(screen.getByLabelText('Interest paid (optional)'), '50000');
    expect(await chooseOption('Category of the interest', 'Food', user)).toEqual(['Bank', 'Food', 'Transport']);
    await save(user);
    await waitFor(() => expect(sent()[1]).toMatchObject({ categoryId: 'food' }));
  });

  it('sends nothing while there is no category for it', async () => {
    getCategories.mockResolvedValue(CATEGORIES.filter(({ type }) => type !== 'income'));
    const { user } = await openPayment(LAN);
    await user.type(amountBox(), '1000');
    await openDetails(user);
    await user.type(screen.getByLabelText('Interest received (optional)'), '50000');
    await save(user);
    expect(screen.getByLabelText('Interest received (optional)')).toHaveAccessibleDescription(/category/i);
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('counts the payment as saved when only the interest fails, and says what is missing', async () => {
    createTransaction.mockResolvedValueOnce({ _id: 'new' }).mockRejectedValueOnce(refusal('X', 'Not now'));
    const { user, onClose } = await openPayment(NAM);
    await user.type(amountBox(), '1000');
    await openDetails(user);
    await user.type(screen.getByLabelText('Interest paid (optional)'), '50000');
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/interest.*Not now/i));
  });

  it('counts in what the wallet has available', async () => {
    getWallets.mockResolvedValue([{ ...CASH, available: 1000000 }]);
    const { user } = await openPayment(NAM);
    await user.type(amountBox(), '1000000');
    expect(screen.queryByText(/more than what is available/)).not.toBeInTheDocument();
    await openDetails(user);
    await user.type(screen.getByLabelText('Interest paid (optional)'), '50000');
    expect(screen.getByText(/more than what is available/)).toHaveTextContent('50,000 ₫');
  });
});

describe('EntrySheet: a new debt', () => {
  it('borrows: the person, the amount, the wallet and the day to pay back', async () => {
    const { user, onClose } = await openSheet();
    await user.click(button('Debt'));
    expect(chosenIn('What happened')).toEqual(['Borrow']);
    await user.type(amountBox(), '2000000');
    await user.type(screen.getByLabelText('Borrowed from'), ' Anh Tư ');
    await pickDate(/^Pay back by/, '2026-12-20', user);
    await user.type(noteBox(), 'phone');
    await save(user);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createDebt).toHaveBeenCalledExactlyOnceWith({
      kind: 'borrow', person: 'Anh Tư', amount: 2000000, note: 'phone', dueDate: '2026-12-20', date: today, walletId: 'cash', categoryId: 'borrow',
    });
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('lends without a day to pay back', async () => {
    const { user } = await openSheet({ kind: 'lend' }, 'Vietcombank');
    await user.type(amountBox(), '700000');
    await user.type(screen.getByLabelText('Lent to'), 'Lan');
    await save(user);
    expect(createDebt).toHaveBeenCalledWith(expect.objectContaining({ kind: 'lend', person: 'Lan', dueDate: null, categoryId: 'lend' }));
  });

  it('asks for the amount and the person, and sends nothing', async () => {
    const { user } = await openSheet({ kind: 'borrow' }, 'Vietcombank');
    await save(user);
    expect(amountBox()).toHaveAccessibleDescription('Please enter an amount greater than 0.');
    expect(screen.getByLabelText('Borrowed from')).toHaveAccessibleDescription(/./);
    expect(createDebt).not.toHaveBeenCalled();
  });

  it('keeps the amount and the person when it changes sides', async () => {
    const { user } = await openSheet({ kind: 'borrow' }, 'Vietcombank');
    await user.type(amountBox(), '700000');
    await user.type(screen.getByLabelText('Borrowed from'), 'Lan');
    await user.click(button('Lend'));
    expect(amountBox()).toHaveValue('700,000');
    expect(screen.getByLabelText('Lent to')).toHaveValue('Lan');
  });

  it('uses a category somebody made for it', async () => {
    getCategories.mockResolvedValue([...CATEGORIES, OWN_BORROW]);
    const { user } = await openSheet({ kind: 'borrow' }, 'Vietcombank');
    await user.type(amountBox(), '1000');
    await user.type(screen.getByLabelText('Borrowed from'), 'Mẹ');
    await openDetails(user);
    expect(await chooseOption('Category', 'Family', user)).toEqual(['Borrow', 'Family']);
    await save(user);
    expect(createDebt).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'family' }));
  });

  it('comes back with everything typed when the API refuses', async () => {
    createDebt.mockRejectedValue(refusal('X', 'Too many debts'));
    const { user, onClose } = await openSheet({ kind: 'borrow' }, 'Vietcombank');
    await user.type(amountBox(), '1000');
    await user.type(screen.getByLabelText('Borrowed from'), 'Mẹ');
    await save(user);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Too many debts'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Borrowed from')).toHaveValue('Mẹ');
  });
});
