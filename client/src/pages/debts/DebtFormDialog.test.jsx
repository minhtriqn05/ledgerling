import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pickDate } from '../../test/pickDate.js';
import { chooseOption } from '../../test/chooseOption.js';
import DebtFormDialog from './DebtFormDialog.tsx';
import { getCategories } from '../../api/categories.ts';
import { updateDebt } from '../../api/debts.ts';
import { getWallets } from '../../api/wallets.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../../api/debts.ts', () => ({ updateDebt: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const cash = { _id: 'w1', name: 'Cash', isDefault: true, archived: false };
const bank = { _id: 'w2', name: 'Vietcombank', isDefault: false, archived: false };
const closed = { _id: 'w3', name: 'Old card', isDefault: false, archived: true };

const DUE = 'Pay back by, optional';

// The four debt categories every account has, and two usual ones
const categories = [
  { _id: 'c-borrow', name: 'Borrow', type: 'debt', debtKind: 'borrow', system: true },
  { _id: 'c-collect', name: 'Collect debt', type: 'debt', debtKind: 'collect', system: true },
  { _id: 'c-lend', name: 'Lend', type: 'debt', debtKind: 'lend', system: true },
  { _id: 'c-repay', name: 'Repay debt', type: 'debt', debtKind: 'repay', system: true },
  { _id: 'c-food', name: 'Food', type: 'expense', debtKind: null, system: false },
  { _id: 'c-salary', name: 'Salary', type: 'income', debtKind: null, system: false },
];
// A debt category the user made. The API sorts by name, so "Bank loan" comes before "Borrow".
const ownBorrow = { _id: 'c-loan', name: 'Bank loan', type: 'debt', debtKind: 'borrow', system: false };
const withOwnCategories = [ownBorrow, ...categories];

// A debt as the API returns it, partly paid back
const debt = {
  _id: 'd1',
  kind: 'borrow',
  person: 'Anh Nam',
  dueDate: '2026-12-20T05:00:00.000Z',
  principal: 5000000,
  paid: 2000000,
  remaining: 3000000,
  status: 'open',
  date: '2026-12-05T05:00:00.000Z',
  wallet: { _id: 'w2', name: 'Vietcombank', archived: false },
  category: categories[0],
  note: 'Repairs',
  payments: 1,
};

// The form once its wallets are there
async function openForm(changes) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  render(<DebtFormDialog debt={{ ...debt, ...changes }} {...handlers} />);
  await screen.findByRole('combobox', { name: 'Wallet' });
  // No pause between two keys: the forms of this file are filled in many times
  return { user: userEvent.setup({ delay: null }), ...handlers };
}

// Types into the fields with these labels, in place of what they hold: { 'Borrowed from': 'Anh Nam', Principal: '5000000' }
async function fill(user, fields) {
  for (const [label, text] of Object.entries(fields)) {
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), text);
  }
}

const click = (user, name) => user.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.resetAllMocks();
  getCategories.mockResolvedValue(categories);
  getWallets.mockResolvedValue([cash, bank, closed]);
  updateDebt.mockResolvedValue(debt);
  // Today is 10 December 2026. Only the clock is frozen: the lists and the calendar still need real timers.
  vi.useFakeTimers({ now: new Date('2026-12-10T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DebtFormDialog', () => {
  describe('more than what is available in the account', () => {
    const poor = { ...cash, balance: 500000, saved: 200000, available: 300000 };
    const warning = () => screen.queryByText(/more than what is available/);

    it('says nothing about money that is borrowed: it came in', async () => {
      getWallets.mockResolvedValue([poor]);
      const { user } = await openForm({ wallet: { _id: 'w1', name: 'Cash' } });
      await fill(user, { Principal: '50000000' });
      expect(warning()).not.toBeInTheDocument();
    });

    it('counts the money a lent debt already took out', async () => {
      const lent = { kind: 'lend', principal: 400000, paid: 0, remaining: 400000, wallet: { _id: 'w1', name: 'Cash' }, category: categories[2] };
      getWallets.mockResolvedValue([poor]);
      const { user } = await openForm(lent);
      expect(warning()).not.toBeInTheDocument();
      await fill(user, { Principal: '700000' });
      expect(warning()).not.toBeInTheDocument();
      await fill(user, { Principal: '750000' });
      expect(warning()).toHaveTextContent('This is 50,000 ₫ more than what is available in Cash (700,000 ₫)');
    });
  });

  describe('for an existing debt', () => {
    it('starts from the debt and says how much was paid back', async () => {
      await openForm();

      expect(screen.getByRole('dialog', { name: 'Edit debt' })).toBeInTheDocument();
      expect(screen.getByLabelText('Borrowed from')).toHaveValue('Anh Nam');
      expect(screen.getByLabelText('Principal')).toHaveValue('5,000,000');
      expect(screen.getByText('Paid back 2,000,000 ₫')).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Wallet' })).toHaveTextContent('Vietcombank');
      expect(screen.getByLabelText('Borrowed on')).toHaveValue('2026-12-05');
      expect(screen.getByLabelText(DUE)).toHaveValue('2026-12-20');
      expect(screen.getByLabelText('Note')).toHaveValue('Repairs');
      // Whether it is borrowed or lent cannot change
      expect(screen.queryByRole('button', { name: /^(Borrow|Lend)$/ })).not.toBeInTheDocument();
    });

    it('uses the words of a lent debt', async () => {
      await openForm({ kind: 'lend', category: categories[2] });

      expect(screen.getByLabelText('Lent to')).toHaveValue('Anh Nam');
      expect(screen.getByText('Collected 2,000,000 ₫')).toBeInTheDocument();
      expect(screen.getByLabelText('Lent on')).toHaveValue('2026-12-05');
    });

    it.each([
      ['borrow', 'Borrowed from', 'Please enter the lender.'],
      ['lend', 'Lent to', 'Please enter the borrower.'],
    ])('asks who it is, and does not take spaces for a name (%s)', async (kind, field, message) => {
      const { user } = await openForm({ kind });
      await fill(user, { [field]: '  ' });
      await click(user, 'Save');
      expect(screen.getByRole('alert')).toHaveTextContent(message);
      expect(updateDebt).not.toHaveBeenCalled();
    });

    it('asks for an amount above 0', async () => {
      const { user } = await openForm({ paid: 0, remaining: 5000000 });
      await fill(user, { Principal: '0' });
      await click(user, 'Save');
      expect(screen.getByRole('alert')).toHaveTextContent('Please enter an amount greater than 0.');
      expect(updateDebt).not.toHaveBeenCalled();
    });

    it('offers no day after today for the debt, and no due date before the day of the debt', async () => {
      const { user } = await openForm();
      const day = async (name) => within(await screen.findByRole('dialog', { name: 'Choose a date' })).getByRole('button', { name });
      await user.click(screen.getByLabelText('Borrowed on'));
      expect(await day('10 December 2026')).toBeEnabled();
      expect(await day('11 December 2026')).toBeDisabled();
      await user.click(await day('5 December 2026'));
      await user.click(screen.getByLabelText(DUE));
      expect(await day('4 December 2026')).toBeDisabled();
      expect(await day('5 December 2026')).toBeEnabled();
    });

    it('does not offer an archived wallet it is not in', async () => {
      const { user } = await openForm();
      expect(await chooseOption('Wallet', 'Cash', user)).toEqual(['Cash', 'Vietcombank']);
    });

    it('does not ask for a category while there is only the default one of the kind', async () => {
      await openForm();
      expect(screen.queryByRole('combobox', { name: 'Category' })).not.toBeInTheDocument();
    });

    it('cannot be sent twice or closed while it is being saved', async () => {
      let answer;
      updateDebt.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      const { user, onSaved } = await openForm();
      await click(user, 'Save');

      expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
      expect(onSaved).not.toHaveBeenCalled();
      await act(async () => answer(debt));
      expect(onSaved).toHaveBeenCalledWith(debt);
      expect(updateDebt).toHaveBeenCalledTimes(1);
    });

    it('closes without saving', async () => {
      const { user, onClose } = await openForm();
      await click(user, 'Close');
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(updateDebt).not.toHaveBeenCalled();
    });

    it('saves the changes, without the kind, the day and the category that stayed the same', async () => {
      const updated = { ...debt, person: 'Chị Hoa', principal: 6000000 };
      updateDebt.mockResolvedValue(updated);
      const { user, onSaved } = await openForm({ version: 3 });

      await fill(user, { 'Borrowed from': 'Chị Hoa', Principal: '6000000' });
      await click(user, 'Save');

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
      expect(updateDebt).toHaveBeenCalledTimes(1);
      const [id, changes] = updateDebt.mock.calls[0];
      expect(id).toBe('d1');
      // toStrictEqual: an untouched day must not be sent at all, so the debt keeps its original time
      expect(changes).toStrictEqual({ person: 'Chị Hoa', amount: 6000000, walletId: 'w2', dueDate: '2026-12-20', note: 'Repairs', version: 3 });
    });

    it('sends another day and another account, and null when the due date is cleared', async () => {
      const { user, onSaved } = await openForm();

      await chooseOption('Wallet', 'Cash', user);
      await pickDate('Borrowed on', '2026-12-02', user);
      await pickDate(DUE, '', user);
      await click(user, 'Save');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith(
        'd1',
        expect.objectContaining({ walletId: 'w1', date: '2026-12-02T12:00:00+07:00', dueDate: null })
      );
    });

    it('refuses to move the day of the debt past its due date, until that one moves too', async () => {
      const { user, onSaved } = await openForm({ dueDate: '2026-12-07T05:00:00.000Z' });

      await pickDate('Borrowed on', '2026-12-08', user);
      await click(user, 'Save');
      expect(screen.getByRole('alert')).toHaveTextContent('The due date cannot be before the day of the debt');
      expect(updateDebt).not.toHaveBeenCalled();

      // The same day is allowed
      await pickDate(DUE, '2026-12-08', user);
      await click(user, 'Save');
      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ date: '2026-12-08T12:00:00+07:00', dueDate: '2026-12-08' }));
    });

    it('cannot go below what was already paid back', async () => {
      const { user, onSaved } = await openForm();

      await fill(user, { Principal: '1999999' });
      await click(user, 'Save');

      expect(screen.getByRole('alert')).toHaveTextContent("The amount can't be less than what was already paid back (2,000,000 ₫).");
      expect(updateDebt).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('can go down to exactly what was paid back, which settles the debt', async () => {
      const { user, onSaved } = await openForm();

      await fill(user, { Principal: '2000000' });
      await click(user, 'Save');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ amount: 2000000 }));
    });

    it('keeps an account that was archived since', async () => {
      const { user, onSaved } = await openForm({ wallet: closed });

      expect(screen.getByRole('combobox', { name: 'Wallet' })).toHaveTextContent('Old card');
      await click(user, 'Save');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ walletId: 'w3' }));
    });

    it('can move to another category of the same kind', async () => {
      getCategories.mockResolvedValue(withOwnCategories);
      const { user, onSaved } = await openForm();

      expect(await chooseOption('Category', 'Bank loan', user)).toEqual(['Bank loan', 'Borrow']);
      await click(user, 'Save');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ categoryId: 'c-loan' }));
    });

    it('stays open with the changes when the API refuses them', async () => {
      // A payment made on another device meanwhile: only the server knows about it
      updateDebt.mockRejectedValue({
        response: { data: { message: 'The amount cannot be less than what was already paid', code: 'DEBT_BELOW_PAID' } },
      });
      const { user, onSaved, onClose } = await openForm();

      await fill(user, { Principal: '2500000' });
      await click(user, 'Save');

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The amount cannot be less than what was already paid back'));
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Principal')).toHaveValue('2,500,000');
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });
  });
});
