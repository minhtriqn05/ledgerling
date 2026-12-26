import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pickDate } from '../../test/pickDate.js';
import { chooseOption } from '../../test/chooseOption.js';
import PaymentDialog from './PaymentDialog.jsx';
import { createTransaction } from '../../api/transactions.js';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/transactions.js', () => ({ createTransaction: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => toast }));

const cash = { _id: 'w1', name: 'Cash', isDefault: true, archived: false };
const bank = { _id: 'w2', name: 'Vietcombank', isDefault: false, archived: false };
const closed = { _id: 'w3', name: 'Old card', isDefault: false, archived: true };

// The categories of an account that uses the app in English, sorted by group and name like the API sorts them.
// "Bank" and "Interest" are not the first of their groups, so a test sees when the dialog takes just any category.
const categories = [
  { _id: 'c-borrow', name: 'Borrow', type: 'debt', debtKind: 'borrow', system: true },
  { _id: 'c-collect', name: 'Collect debt', type: 'debt', debtKind: 'collect', system: true },
  { _id: 'c-lend', name: 'Lend', type: 'debt', debtKind: 'lend', system: true },
  { _id: 'c-repay', name: 'Repay debt', type: 'debt', debtKind: 'repay', system: true },
  { _id: 'c-allowance', name: 'Allowance', type: 'expense', debtKind: null, system: false },
  { _id: 'c-bank', name: 'Bank', type: 'expense', debtKind: null, system: false },
  { _id: 'c-food', name: 'Food', type: 'expense', debtKind: null, system: false },
  { _id: 'c-bonus', name: 'Bonus', type: 'income', debtKind: null, system: false },
  { _id: 'c-interest', name: 'Interest', type: 'income', debtKind: null, system: false },
  { _id: 'c-salary', name: 'Salary', type: 'income', debtKind: null, system: false },
];

// Both debts went through the bank account, which is not the default one
const borrowed = { _id: 'd1', kind: 'borrow', person: 'Anh Nam', date: '2026-11-20T05:00:00.000Z', principal: 5000000, paid: 2000000, remaining: 3000000, status: 'open', wallet: bank };
const lent = { _id: 'd2', kind: 'lend', person: 'Chị Hoa', date: '2026-11-20T05:00:00.000Z', principal: 1000000, paid: 0, remaining: 1000000, status: 'open', wallet: bank };

// The labels of the two amounts
const PAID_BACK = 'Amount paid back';
const COLLECTED = 'Amount collected';
const INTEREST_PAID = 'Interest paid (optional)';
const INTEREST_RECEIVED = 'Interest received (optional)';

function renderDialog(debt, props = {}) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  render(<PaymentDialog debt={debt} wallets={[cash, bank, closed]} categories={categories} {...handlers} {...props} />);
  // No pause between two keys: the forms of this file are filled in many times
  return { user: userEvent.setup({ delay: null }), ...handlers };
}

const type = (user, label, text) => user.type(screen.getByLabelText(label), text);
const click = (user, name) => user.click(screen.getByRole('button', { name }));

beforeAll(() => {
  // jsdom has no <dialog> behaviour yet; the Modal only needs showModal to exist
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
});

beforeEach(() => {
  vi.resetAllMocks();
  createTransaction.mockResolvedValue({ _id: 't1' });
  // Today is 10 December 2026. Only the clock is frozen: the lists and the calendar still need real timers.
  vi.useFakeTimers({ now: new Date('2026-12-10T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('PaymentDialog', () => {
  it.each([
    ['borrowed', borrowed, 'Pay back Anh Nam', 'still to pay back', '3,000,000 ₫'],
    ['lent', lent, 'Collect from Chị Hoa', 'still to collect', '1,000,000 ₫'],
  ])('says whose debt it is and what is left of it (%s)', (_kind, debt, title, caption, remaining) => {
    renderDialog(debt);

    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
    expect(screen.getByText(caption)).toBeInTheDocument();
    expect(screen.getByText(remaining)).toBeInTheDocument();
  });

  it('pays a borrowed debt back with the debt, its category, the account, the day and the note', async () => {
    const { user, onSaved } = renderDialog(borrowed);

    await type(user, PAID_BACK, '1000000');
    await pickDate('Date', '2026-12-05', user);
    await type(user, 'Note', ' First part ');
    await click(user, 'Pay back');

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(createTransaction).toHaveBeenCalledWith({
      categoryId: 'c-repay',
      debtId: 'd1',
      amount: 1000000,
      walletId: 'w2',
      date: '2026-12-05T12:00:00+07:00',
      note: 'First part',
    });
  });

  it('collects a lent debt into the account the user chooses, today unless another day is picked', async () => {
    const { user, onSaved } = renderDialog(lent);

    await type(user, COLLECTED, '400000');
    await chooseOption('Into the wallet', 'Cash', user);
    await click(user, 'Collect');

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(createTransaction).toHaveBeenCalledWith({
      categoryId: 'c-collect',
      debtId: 'd2',
      amount: 400000,
      walletId: 'w1',
      date: '2026-12-10T12:00:00+07:00',
      note: '',
    });
  });

  it('fills in everything that is left with "All of it", which settles the debt at once', async () => {
    const { user, onSaved } = renderDialog(borrowed);

    // The amount in the name of the button has a non-breaking space, so its text is checked on its own
    const allOfIt = screen.getByRole('button', { name: /^All of it/ });
    expect(allOfIt).toHaveTextContent('All of it (3,000,000 ₫)');
    await user.click(allOfIt);
    expect(screen.getByLabelText(PAID_BACK)).toHaveValue('3,000,000');
    await click(user, 'Pay back');

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ debtId: 'd1', amount: 3000000 }));
  });

  it('refuses more than what is left, without asking the API', async () => {
    const { user, onSaved } = renderDialog(borrowed);

    await type(user, PAID_BACK, '3000001');
    await click(user, 'Pay back');

    expect(screen.getByRole('alert')).toHaveTextContent('The amount is more than what is left (3,000,000 ₫).');
    expect(createTransaction).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('asks for an amount and sends nothing, not even the interest', async () => {
    const { user } = renderDialog(borrowed);

    await type(user, INTEREST_PAID, '50000');
    await click(user, 'Pay back');

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter an amount greater than 0.');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('keeps only the digits of both amounts and shows them grouped', async () => {
    const { user } = renderDialog(borrowed);

    await type(user, PAID_BACK, '1a2.5,0e0');
    expect(screen.getByLabelText(PAID_BACK)).toHaveValue('12,500');
    await type(user, INTEREST_PAID, '-1500 đ');
    expect(screen.getByLabelText(INTEREST_PAID)).toHaveValue('1,500');
  });

  it('offers no day before the day of the debt', async () => {
    const { user } = renderDialog(borrowed);
    await user.click(screen.getByLabelText('Date'));
    const calendar = await screen.findByRole('dialog', { name: 'Choose a date' });
    await user.click(within(calendar).getByRole('button', { name: 'Previous month' }));

    const day = (date) => calendar.querySelector(`[data-month="2026-11"] [data-day="${date}"]`);
    expect(day('2026-11-19')).toBeDisabled();
    expect(day('2026-11-20')).toBeEnabled();
    expect(within(calendar).getByRole('button', { name: 'Previous month' })).toBeDisabled();
  });

  it('refuses a day before the debt without asking the API, for a debt that starts later than today', async () => {
    const { user, onSaved } = renderDialog({ ...borrowed, date: '2026-12-12T05:00:00.000Z' });

    await type(user, PAID_BACK, '1000');
    await click(user, 'Pay back');

    expect(screen.getByRole('alert')).toHaveTextContent('A payment cannot be before the day of the debt (12 Dec 2026).');
    expect(createTransaction).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('offers no day after today', async () => {
    const { user } = renderDialog(borrowed);

    await user.click(screen.getByLabelText('Date'));
    const calendar = within(await screen.findByRole('dialog', { name: 'Choose a date' }));
    expect(calendar.getByRole('button', { name: '10 December 2026' })).toBeEnabled();
    expect(calendar.getByRole('button', { name: '11 December 2026' })).toBeDisabled();
  });

  describe('with interest', () => {
    it('saves paid interest as an expense of its own in Bank, on top of the whole debt', async () => {
      const { user, onSaved } = renderDialog(borrowed);

      await click(user, /^All of it/);
      await type(user, INTEREST_PAID, '50000');
      await pickDate('Date', '2026-12-05', user);
      await click(user, 'Pay back');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(createTransaction).toHaveBeenCalledTimes(2);
      expect(createTransaction).toHaveBeenNthCalledWith(1, expect.objectContaining({ categoryId: 'c-repay', debtId: 'd1', amount: 3000000 }));
      // Same account and day as the payment, but no debt: the interest does not pay anything back
      expect(createTransaction).toHaveBeenNthCalledWith(2, {
        categoryId: 'c-bank',
        amount: 50000,
        walletId: 'w2',
        date: '2026-12-05T12:00:00+07:00',
        note: 'Interest paid to Anh Nam',
      });
    });

    it('saves received interest as an income of its own in Interest', async () => {
      const { user, onSaved } = renderDialog(lent);

      await type(user, COLLECTED, '400000');
      await type(user, INTEREST_RECEIVED, '20000');
      await click(user, 'Collect');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(createTransaction).toHaveBeenCalledTimes(2);
      expect(createTransaction).toHaveBeenNthCalledWith(1, expect.objectContaining({ categoryId: 'c-collect', debtId: 'd2', amount: 400000 }));
      expect(createTransaction).toHaveBeenNthCalledWith(2, {
        categoryId: 'c-interest',
        amount: 20000,
        walletId: 'w2',
        date: '2026-12-10T12:00:00+07:00',
        note: 'Interest from Chị Hoa',
      });
    });

    it.each([
      ['borrow', borrowed, 'Ngân hàng'],
      ['lend', lent, 'Tiền lãi'],
    ])('starts with the right category for an account with Vietnamese names (%s)', (_kind, debt, name) => {
      const vietnamese = [
        { _id: 'v1', name: 'Ăn uống', type: 'expense' },
        { _id: 'v2', name: 'Ngân hàng', type: 'expense' },
        { _id: 'v3', name: 'Lương', type: 'income' },
        { _id: 'v4', name: 'Tiền lãi', type: 'income' },
      ];
      renderDialog(debt, { categories: vietnamese });

      expect(screen.getByRole('combobox', { name: 'Category of the interest' })).toHaveTextContent(name);
    });

    it('can put it in another expense category, never in an income or a debt one', async () => {
      const { user, onSaved } = renderDialog(borrowed);

      await type(user, PAID_BACK, '1000000');
      await type(user, INTEREST_PAID, '50000');
      expect(await chooseOption('Category of the interest', 'Food', user)).toEqual(['Allowance', 'Bank', 'Food']);
      await click(user, 'Pay back');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(createTransaction).toHaveBeenNthCalledWith(2, expect.objectContaining({ categoryId: 'c-food', amount: 50000 }));
    });

    it('sends nothing while there is no category for it', async () => {
      const { user } = renderDialog(borrowed, { categories: categories.filter((category) => category.type !== 'expense') });

      await type(user, PAID_BACK, '1000000');
      await type(user, INTEREST_PAID, '50000');
      await click(user, 'Pay back');

      expect(screen.getByRole('alert')).toHaveTextContent('Please choose a category for the interest.');
      expect(createTransaction).not.toHaveBeenCalled();
    });

    it('counts the payment as saved when only the interest fails, and says what is missing', async () => {
      createTransaction
        .mockResolvedValueOnce({ _id: 't1' })
        .mockRejectedValueOnce({ response: { data: { message: 'Category not found', code: 'CATEGORY_NOT_FOUND' } } });
      const { user, onSaved } = renderDialog(borrowed);

      await type(user, PAID_BACK, '1000000');
      await type(user, INTEREST_PAID, '50000');
      await click(user, 'Pay back');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(createTransaction).toHaveBeenCalledTimes(2);
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith('The payment was saved, but the interest was not: Category not found');
    });
  });

  it('starts with the account of the debt and does not offer an archived one', async () => {
    const { user } = renderDialog(borrowed);

    expect(screen.getByRole('combobox', { name: 'From the wallet' })).toHaveTextContent('Vietcombank');
    expect(await chooseOption('From the wallet', 'Cash', user)).toEqual(['Cash', 'Vietcombank']);
  });

  it('uses the default account when the one of the debt was archived', async () => {
    const { user, onSaved } = renderDialog({ ...borrowed, wallet: closed });

    expect(screen.getByRole('combobox', { name: 'From the wallet' })).toHaveTextContent('Cash');
    await type(user, PAID_BACK, '1000000');
    await click(user, 'Pay back');

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ walletId: 'w1' }));
  });

  it('does not ask for a category while there is only the default one for this payment', () => {
    renderDialog(borrowed);

    expect(screen.queryByRole('combobox', { name: 'Category' })).not.toBeInTheDocument();
  });

  it('offers the categories the user made for this kind of payment, after the default one', async () => {
    // The API sorts by name, so the own category comes before "Repay debt"
    const ownRepay = { _id: 'c-loan', name: 'Bank loan', type: 'debt', debtKind: 'repay', system: false };
    const ownCollect = { _id: 'c-friends', name: 'From friends', type: 'debt', debtKind: 'collect', system: false };
    const { user, onSaved } = renderDialog(borrowed, { categories: [ownRepay, ownCollect, ...categories] });

    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Repay debt');
    expect(await chooseOption('Category', 'Bank loan', user)).toEqual(['Repay debt', 'Bank loan']);
    await type(user, PAID_BACK, '1000000');
    await click(user, 'Pay back');

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'c-loan', debtId: 'd1' }));
  });

  it('waits for the categories: a payment needs one', async () => {
    const { user } = renderDialog(borrowed, { categories: null });
    expect(screen.getByText('Loading categories…')).toBeInTheDocument();

    await type(user, PAID_BACK, '1000000');
    await click(user, 'Pay back');

    expect(screen.getByRole('alert')).toHaveTextContent('Loading categories…');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('says when the categories could not be loaded, and offers to load them again', async () => {
    const onReloadCategories = vi.fn();
    const { user } = renderDialog(borrowed, { categories: null, categoriesFailed: true, onReloadCategories });
    expect(screen.getByText('Categories could not be loaded.')).toBeInTheDocument();

    await type(user, PAID_BACK, '1000000');
    await click(user, 'Pay back');
    expect(screen.getByRole('alert')).toHaveTextContent('Categories could not be loaded.');
    expect(createTransaction).not.toHaveBeenCalled();

    await click(user, 'Try again');
    expect(onReloadCategories).toHaveBeenCalledTimes(1);
  });

  it('cannot be sent twice or closed while the payment is being saved', async () => {
    let answer;
    createTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { user, onSaved } = renderDialog(borrowed);

    await type(user, PAID_BACK, '1000000');
    await click(user, 'Pay back');

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    expect(onSaved).not.toHaveBeenCalled();

    await act(async () => answer({ _id: 't1' }));
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(createTransaction).toHaveBeenCalledTimes(1);
  });

  it('stays open with its fields when the API refuses the payment, and does not send the interest', async () => {
    createTransaction.mockRejectedValue({
      response: { data: { message: 'The amount is more than what is left of this debt', code: 'PAYMENT_TOO_MUCH' } },
    });
    const { user, onSaved, onClose } = renderDialog(borrowed);

    await type(user, PAID_BACK, '1000000');
    await type(user, INTEREST_PAID, '50000');
    await click(user, 'Pay back');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The amount is more than what is left of this debt'));
    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(PAID_BACK)).toHaveValue('1,000,000');
    expect(screen.getByLabelText(INTEREST_PAID)).toHaveValue('50,000');
    // It can be tried again
    expect(screen.getByRole('button', { name: 'Pay back' })).toBeEnabled();
  });

  it('warns when the payment and its interest are more than what is available in the account', async () => {
    const poor = { ...bank, balance: 1000000, saved: 0, available: 1000000 };
    const { user } = renderDialog(borrowed, { wallets: [cash, poor] });
    await type(user, PAID_BACK, '1000000');
    expect(screen.queryByText(/more than what is available/)).not.toBeInTheDocument();
    await type(user, INTEREST_PAID, '50000');
    expect(screen.getByText(/more than what is available/)).toHaveTextContent(
      'This is 50,000 ₫ more than what is available in Vietcombank (1,000,000 ₫), so its balance drops below zero.'
    );
  });

  it('does not warn when the money comes in', async () => {
    const poor = { ...bank, balance: 0, saved: 0, available: 0 };
    const { user } = renderDialog(lent, { wallets: [cash, poor] });
    await type(user, COLLECTED, '1000000');
    expect(screen.queryByText(/more than what is available/)).not.toBeInTheDocument();
  });

  it('closes without saving with Cancel', async () => {
    const { user, onSaved, onClose } = renderDialog(borrowed);

    await click(user, 'Cancel');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(createTransaction).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
