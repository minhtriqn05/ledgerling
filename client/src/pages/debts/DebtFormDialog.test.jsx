import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pickDate } from '../../test/pickDate.js';
import { chooseOption } from '../../test/chooseOption.js';
import DebtFormDialog from './DebtFormDialog.jsx';
import { createDebt, updateDebt } from '../../api/debts.js';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/debts.js', () => ({ createDebt: vi.fn(), updateDebt: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => toast }));

const cash = { _id: 'w1', name: 'Cash', isDefault: true, archived: false };
const bank = { _id: 'w2', name: 'Vietcombank', isDefault: false, archived: false };
const closed = { _id: 'w3', name: 'Old card', isDefault: false, archived: true };

// The four debt categories every account has, and two usual ones
const categories = [
  { _id: 'c-borrow', name: 'Borrow', type: 'debt', debtKind: 'borrow', system: true },
  { _id: 'c-collect', name: 'Collect debt', type: 'debt', debtKind: 'collect', system: true },
  { _id: 'c-lend', name: 'Lend', type: 'debt', debtKind: 'lend', system: true },
  { _id: 'c-repay', name: 'Repay debt', type: 'debt', debtKind: 'repay', system: true },
  { _id: 'c-food', name: 'Food', type: 'expense', debtKind: null, system: false },
  { _id: 'c-salary', name: 'Salary', type: 'income', debtKind: null, system: false },
];
// Two debt categories the user made. The API sorts by name, so "Bank loan" comes before "Borrow".
const ownBorrow = { _id: 'c-loan', name: 'Bank loan', type: 'debt', debtKind: 'borrow', system: false };
const ownLend = { _id: 'c-friends', name: 'To friends', type: 'debt', debtKind: 'lend', system: false };
const withOwnCategories = [ownBorrow, ...categories, ownLend];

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

function renderDialog(props = {}) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  render(<DebtFormDialog wallets={[cash, bank, closed]} categories={categories} {...handlers} {...props} />);
  // No pause between two keys: the forms of this file are filled in many times
  return { user: userEvent.setup({ delay: null }), ...handlers };
}

// Types into the fields with these labels, in place of what they hold: { Lender: 'Anh Nam', Principal: '5000000' }
async function fill(user, fields) {
  for (const [label, text] of Object.entries(fields)) {
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), text);
  }
}

const click = (user, name) => user.click(screen.getByRole('button', { name }));

beforeAll(() => {
  // jsdom has no <dialog> behaviour yet; the Modal only needs showModal to exist
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
});

beforeEach(() => {
  vi.resetAllMocks();
  createDebt.mockResolvedValue(debt);
  updateDebt.mockResolvedValue(debt);
  // Today is 10 December 2026. Only the clock is frozen: the lists and the calendar still need real timers.
  vi.useFakeTimers({ now: new Date('2026-12-10T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DebtFormDialog', () => {
  describe('for a new debt', () => {
    it('starts empty, with the default account and today, and explains what borrowing does', () => {
      renderDialog({ kind: 'borrow' });

      expect(screen.getByRole('dialog', { name: 'Borrow money' })).toBeInTheDocument();
      expect(screen.getByText('The money comes into the wallet and what you still have to pay goes up.')).toBeInTheDocument();
      expect(screen.getByLabelText('Lender')).toHaveValue('');
      expect(screen.getByLabelText('Principal')).toHaveValue('');
      expect(screen.getByRole('combobox', { name: 'Into the wallet' })).toHaveTextContent('Cash');
      expect(screen.getByLabelText('Borrowed on')).toHaveValue('2026-12-10');
      expect(screen.getByLabelText('Due date (optional)')).toHaveValue('');
      expect(screen.getByLabelText('Note')).toHaveValue('');
    });

    it('saves borrowed money: the lender, the amount, the account it goes to, the days and the note', async () => {
      const { user, onSaved } = renderDialog({ kind: 'borrow' });

      await fill(user, { Lender: ' Anh Nam ', Principal: '5000000', Note: ' Repairs ' });
      await chooseOption('Into the wallet', 'Vietcombank', user);
      await pickDate('Borrowed on', '2026-12-05', user);
      await pickDate('Due date (optional)', '2026-12-20', user);
      await click(user, 'Save debt');

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(debt));
      expect(createDebt).toHaveBeenCalledTimes(1);
      expect(createDebt).toHaveBeenCalledWith({
        kind: 'borrow',
        person: 'Anh Nam',
        amount: 5000000,
        walletId: 'w2',
        categoryId: 'c-borrow',
        date: '2026-12-05T12:00:00+07:00',
        dueDate: '2026-12-20',
        note: 'Repairs',
      });
    });

    it('saves lent money with only a name and an amount: from the default account, today and with no due date', async () => {
      const { user, onSaved } = renderDialog({ kind: 'lend' });

      await fill(user, { Borrower: 'Chị Hoa', Principal: '1000000' });
      await click(user, 'Save debt');

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(debt));
      expect(createDebt).toHaveBeenCalledWith({
        kind: 'lend',
        person: 'Chị Hoa',
        amount: 1000000,
        walletId: 'w1',
        categoryId: 'c-lend',
        date: '2026-12-10T12:00:00+07:00',
        dueDate: null,
        note: '',
      });
    });

    it('can still switch to lending, which changes its words and sends the other kind', async () => {
      const { user } = renderDialog({ kind: 'borrow' });

      await click(user, 'Lent');

      expect(screen.getByRole('dialog', { name: 'Lend money' })).toBeInTheDocument();
      expect(screen.getByText('The money leaves the wallet and what you still have to collect goes up.')).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'From the wallet' })).toBeInTheDocument();
      expect(screen.getByLabelText('Lent on')).toBeInTheDocument();
      await fill(user, { Borrower: 'Chị Hoa', Principal: '1000000' });
      await click(user, 'Save debt');
      expect(createDebt).toHaveBeenCalledWith(expect.objectContaining({ kind: 'lend', categoryId: 'c-lend' }));
    });

    it('asks who it is, and does not take spaces for a name', async () => {
      const { user, onSaved } = renderDialog({ kind: 'borrow' });

      await fill(user, { Lender: '  ', Principal: '5000000' });
      await click(user, 'Save debt');

      expect(screen.getByRole('alert')).toHaveTextContent('Please enter who it is.');
      expect(createDebt).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
    });

    it.each([
      ['nothing', ''],
      ['a zero', '0'],
    ])('asks for an amount when the field holds %s', async (_what, typed) => {
      const { user, onSaved } = renderDialog({ kind: 'borrow' });

      await fill(user, { Lender: 'Anh Nam' });
      if (typed) await fill(user, { Principal: typed });
      await click(user, 'Save debt');

      expect(screen.getByRole('alert')).toHaveTextContent('Please enter an amount greater than 0.');
      expect(createDebt).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('keeps only the digits of the amount and shows them grouped', async () => {
      const { user } = renderDialog();

      await fill(user, { Principal: '1a2.5,0e0' });
      expect(screen.getByLabelText('Principal')).toHaveValue('12,500');
    });

    it('offers no day after today for the day of the debt', async () => {
      const { user } = renderDialog({ kind: 'borrow' });

      await user.click(screen.getByLabelText('Borrowed on'));
      const calendar = within(await screen.findByRole('dialog', { name: 'Choose a date' }));
      expect(calendar.getByRole('button', { name: '10 December 2026' })).toBeEnabled();
      expect(calendar.getByRole('button', { name: '11 December 2026' })).toBeDisabled();
    });

    it('offers no due date before the day of the debt', async () => {
      const { user } = renderDialog({ kind: 'borrow' });

      await user.click(screen.getByLabelText('Due date (optional)'));
      const calendar = within(await screen.findByRole('dialog', { name: 'Choose a date' }));
      expect(calendar.getByRole('button', { name: '9 December 2026' })).toBeDisabled();
      expect(calendar.getByRole('button', { name: '10 December 2026' })).toBeEnabled();
      expect(calendar.getByRole('button', { name: '11 December 2026' })).toBeEnabled();
    });

    it('does not offer an archived account', async () => {
      const { user } = renderDialog({ kind: 'borrow' });

      expect(await chooseOption('Into the wallet', 'Vietcombank', user)).toEqual(['Cash', 'Vietcombank']);
    });

    it('leaves the choice of the account to the API while there is none to choose from', async () => {
      const { user, onSaved } = renderDialog({ kind: 'borrow', wallets: [] });

      expect(screen.queryByRole('combobox', { name: 'Into the wallet' })).not.toBeInTheDocument();
      await fill(user, { Lender: 'Anh Nam', Principal: '5000000' });
      await click(user, 'Save debt');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(createDebt.mock.calls[0][0]).not.toHaveProperty('walletId');
    });

    it('does not ask for a category while there is only the default one of the kind', () => {
      renderDialog({ kind: 'borrow' });

      expect(screen.queryByRole('combobox', { name: 'Category' })).not.toBeInTheDocument();
    });

    it('offers the categories the user made for this kind, and starts with the default one', async () => {
      const { user } = renderDialog({ kind: 'borrow', categories: withOwnCategories });

      expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Borrow');
      expect(await chooseOption('Category', 'Bank loan', user)).toEqual(['Bank loan', 'Borrow']);
      await fill(user, { Lender: 'Anh Nam', Principal: '5000000' });
      await click(user, 'Save debt');
      expect(createDebt).toHaveBeenCalledWith(expect.objectContaining({ kind: 'borrow', categoryId: 'c-loan' }));
    });

    it('forgets the chosen category when the kind changes: it belongs to the other kind', async () => {
      const { user } = renderDialog({ kind: 'borrow', categories: withOwnCategories });
      await chooseOption('Category', 'Bank loan', user);

      await click(user, 'Lent');

      expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Lend');
      await fill(user, { Borrower: 'Chị Hoa', Principal: '1000000' });
      await click(user, 'Save debt');
      expect(createDebt).toHaveBeenCalledWith(expect.objectContaining({ kind: 'lend', categoryId: 'c-lend' }));
    });

    it('cannot be sent twice or closed while it is being saved', async () => {
      let answer;
      createDebt.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      const { user, onSaved } = renderDialog({ kind: 'borrow' });
      await fill(user, { Lender: 'Anh Nam', Principal: '5000000' });
      await click(user, 'Save debt');

      expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
      expect(onSaved).not.toHaveBeenCalled();

      await act(async () => answer(debt));
      expect(onSaved).toHaveBeenCalledWith(debt);
      expect(createDebt).toHaveBeenCalledTimes(1);
    });

    it('stays open with its fields when the API refuses the debt', async () => {
      createDebt.mockRejectedValue({ response: { data: { message: 'Wallet is archived', code: 'WALLET_ARCHIVED' } } });
      const { user, onSaved, onClose } = renderDialog({ kind: 'borrow' });
      await fill(user, { Lender: 'Anh Nam', Principal: '5000000' });
      await click(user, 'Save debt');

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This wallet is archived'));
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Lender')).toHaveValue('Anh Nam');
      expect(screen.getByLabelText('Principal')).toHaveValue('5,000,000');
      // It can be tried again
      expect(screen.getByRole('button', { name: 'Save debt' })).toBeEnabled();
    });

    it('closes without saving with Cancel', async () => {
      const { user, onClose } = renderDialog({ kind: 'borrow' });

      await click(user, 'Cancel');

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(createDebt).not.toHaveBeenCalled();
    });
  });

  describe('more than what is available in the account', () => {
    const poor = { ...cash, balance: 500000, saved: 200000, available: 300000 };
    const warning = () => screen.queryByText(/more than what is available/);

    it('warns when the money is lent, not when it is borrowed', async () => {
      const { user } = renderDialog({ wallets: [poor], kind: 'lend' });
      await fill(user, { Principal: '400000' });
      expect(warning()).toHaveTextContent('This is 100,000 ₫ more than what is available in Cash (300,000 ₫)');
      await click(user, 'Borrowed');
      expect(warning()).not.toBeInTheDocument();
    });

    it('counts the money a lent debt already took out', async () => {
      const lent = { ...debt, kind: 'lend', principal: 400000, paid: 0, remaining: 400000, wallet: { _id: 'w1', name: 'Cash' }, category: categories[2] };
      const { user } = renderDialog({ debt: lent, wallets: [poor] });
      expect(warning()).not.toBeInTheDocument();
      await fill(user, { Principal: '700000' });
      expect(warning()).not.toBeInTheDocument();
      await fill(user, { Principal: '750000' });
      expect(warning()).toHaveTextContent('This is 50,000 ₫ more than what is available in Cash (700,000 ₫)');
    });
  });

  describe('for an existing debt', () => {
    it('starts from the debt, says how much was paid back and keeps the kind locked', () => {
      renderDialog({ debt });

      expect(screen.getByRole('dialog', { name: 'Edit debt' })).toBeInTheDocument();
      expect(screen.getByLabelText('Lender')).toHaveValue('Anh Nam');
      expect(screen.getByLabelText('Principal')).toHaveValue('5,000,000');
      expect(screen.getByText('Paid back 2,000,000 ₫')).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Into the wallet' })).toHaveTextContent('Vietcombank');
      expect(screen.getByLabelText('Borrowed on')).toHaveValue('2026-12-05');
      expect(screen.getByLabelText('Due date (optional)')).toHaveValue('2026-12-20');
      expect(screen.getByLabelText('Note')).toHaveValue('Repairs');

      const kinds = within(screen.getByRole('group', { name: 'Kind' }));
      expect(kinds.getByRole('button', { name: 'Borrowed' })).toHaveAttribute('aria-pressed', 'true');
      expect(kinds.getByRole('button', { name: 'Borrowed' })).toBeDisabled();
      expect(kinds.getByRole('button', { name: 'Lent' })).toBeDisabled();
      expect(screen.getByText("The kind of a debt can't be changed.")).toBeInTheDocument();
    });

    it('uses the words of a lent debt', () => {
      renderDialog({ debt: { ...debt, kind: 'lend', category: categories[2] } });

      expect(screen.getByLabelText('Borrower')).toHaveValue('Anh Nam');
      expect(screen.getByText('Collected 2,000,000 ₫')).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'From the wallet' })).toHaveTextContent('Vietcombank');
      expect(screen.getByLabelText('Lent on')).toHaveValue('2026-12-05');
    });

    it('saves the changes, without the kind, the day and the category that stayed the same', async () => {
      const updated = { ...debt, person: 'Chị Hoa', principal: 6000000 };
      updateDebt.mockResolvedValue(updated);
      const { user, onSaved } = renderDialog({ debt });

      await fill(user, { Lender: 'Chị Hoa', Principal: '6000000' });
      await click(user, 'Save changes');

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(updated));
      expect(updateDebt).toHaveBeenCalledTimes(1);
      const [id, changes] = updateDebt.mock.calls[0];
      expect(id).toBe('d1');
      // toStrictEqual: an untouched day must not be sent at all, so the debt keeps its original time
      expect(changes).toStrictEqual({ person: 'Chị Hoa', amount: 6000000, walletId: 'w2', dueDate: '2026-12-20', note: 'Repairs' });
      expect(createDebt).not.toHaveBeenCalled();
    });

    it('sends another day and another account, and null when the due date is cleared', async () => {
      const { user, onSaved } = renderDialog({ debt });

      await chooseOption('Into the wallet', 'Cash', user);
      await pickDate('Borrowed on', '2026-12-02', user);
      await pickDate('Due date (optional)', '', user);
      await click(user, 'Save changes');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith(
        'd1',
        expect.objectContaining({ walletId: 'w1', date: '2026-12-02T12:00:00+07:00', dueDate: null })
      );
    });

    it('refuses to move the day of the debt past its due date, until that one moves too', async () => {
      const { user, onSaved } = renderDialog({ debt: { ...debt, dueDate: '2026-12-07T05:00:00.000Z' } });

      await pickDate('Borrowed on', '2026-12-08', user);
      await click(user, 'Save changes');
      expect(screen.getByRole('alert')).toHaveTextContent('The due date cannot be before the day of the debt');
      expect(updateDebt).not.toHaveBeenCalled();

      // The same day is allowed
      await pickDate('Due date (optional)', '2026-12-08', user);
      await click(user, 'Save changes');
      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ date: '2026-12-08T12:00:00+07:00', dueDate: '2026-12-08' }));
    });

    it('cannot go below what was already paid back', async () => {
      const { user, onSaved } = renderDialog({ debt });

      await fill(user, { Principal: '1999999' });
      await click(user, 'Save changes');

      expect(screen.getByRole('alert')).toHaveTextContent("The amount can't be less than what was already paid back (2,000,000 ₫).");
      expect(updateDebt).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('can go down to exactly what was paid back, which settles the debt', async () => {
      const { user, onSaved } = renderDialog({ debt });

      await fill(user, { Principal: '2000000' });
      await click(user, 'Save changes');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ amount: 2000000 }));
    });

    it('keeps an account that was archived since', async () => {
      const { user, onSaved } = renderDialog({ debt: { ...debt, wallet: closed } });

      expect(screen.getByRole('combobox', { name: 'Into the wallet' })).toHaveTextContent('Old card');
      await click(user, 'Save changes');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ walletId: 'w3' }));
    });

    it('can move to another category of the same kind', async () => {
      const { user, onSaved } = renderDialog({ debt, categories: withOwnCategories });

      expect(await chooseOption('Category', 'Bank loan', user)).toEqual(['Bank loan', 'Borrow']);
      await click(user, 'Save changes');

      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
      expect(updateDebt).toHaveBeenCalledWith('d1', expect.objectContaining({ categoryId: 'c-loan' }));
    });

    it('stays open with the changes when the API refuses them', async () => {
      // A payment made on another device meanwhile: only the server knows about it
      updateDebt.mockRejectedValue({
        response: { data: { message: 'The amount cannot be less than what was already paid', code: 'DEBT_BELOW_PAID' } },
      });
      const { user, onSaved, onClose } = renderDialog({ debt });

      await fill(user, { Principal: '2500000' });
      await click(user, 'Save changes');

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The amount cannot be less than what was already paid back'));
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Principal')).toHaveValue('2,500,000');
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    });
  });
});
